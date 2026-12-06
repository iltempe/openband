import { describe, expect, it, beforeAll } from 'vitest';
import { mix, pointsOf } from '../../automation';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { DOMParser } from '@xmldom/xmldom';
import { strFromU8, unzipSync, zipSync } from 'fflate';
import { setDomParser } from './xml';
import { dawprojectToProject } from './import';
import { projectToDawproject, OPENBAND_JSON, type ExportSample } from './export';
import { reportLine } from './report';
import { useStore } from '../../store';
import { commands } from '../../commands';
import { canonicalJSON } from '../../versions/canonical';
import type { Project } from '../../types';

const FIX = path.join(__dirname, '..', '..', '__fixtures__', 'dawproject');
const SCHEMA = path.join(__dirname, 'schema', 'Project.xsd');
const load = (name: string) => new Uint8Array(fs.readFileSync(path.join(FIX, name)));
const codes = (r: { items: { code: string }[] }) => r.items.map((i) => i.code);

beforeAll(() => setDomParser(DOMParser as unknown as { new (): globalThis.DOMParser }));

describe('DAWproject import: Bitwig-style fixture', () => {
  it('imports tracks, notes, warped audio, markers and automation, and reports the rest', () => {
    const { project: p, samples, report } = dawprojectToProject(load('bitwig-5.dawproject'));
    expect(report.application).toBe('Bitwig Studio 5.0');
    expect(report.lossless).toBe(false);
    expect(p.bpm).toBe(149);
    expect(p.name).toBe('Bitwig demo');
    expect(p.tracks.map((t) => [t.name, t.kind])).toEqual([
      ['Bass', 'instrument'],
      ['Drumloop', 'audio'],
    ]);
    const [bass, loop] = p.tracks;
    expect(bass.instrument).toBe('sub-bass'); // Surge XT on a track called Bass → the closest preset
    expect(bass.volume).toBeCloseTo(0.65914 * 0.8, 3);
    expect(bass.color).toBe('#a2eabf');
    expect(loop.pan).toBeCloseTo(0.5, 3);
    const notes = p.regions.find((r) => r.trackId === bass.id)!;
    expect(notes.length).toBe(8);
    expect(notes.notes).toHaveLength(9);
    expect(notes.notes[0]).toMatchObject({ pitch: 65, start: 0, duration: 0.25 });
    expect(notes.notes[0].velocity).toBeCloseTo(0.787, 2);
    const audio = p.regions.find((r) => r.trackId === loop.id)!;
    expect(audio.audio).toMatchObject({ sampleId: 'dawp:0', offset: 0 });
    // The warp map (2.82 s of audio over 8 beats at 149 BPM) becomes a fixed stretch.
    expect(audio.audio!.stretch?.mode).toBe('fixed');
    expect(audio.audio!.stretch!.ratio!).toBeCloseTo((8 * 60) / 149 / 2.823541666666667, 3);
    expect(samples).toHaveLength(1);
    expect(samples[0].name).toBe('Drumfunk3 170bpm.wav');
    expect(pointsOf(bass, mix('volume'))?.map((x) => x.beat)).toEqual([0, 8]);
    expect(pointsOf(bass, mix('volume'))![0].value).toBeCloseTo(0.16, 3);
    expect(p.sections?.map((s) => [s.name, s.start, s.length])).toEqual([
      ['Intro', 0, 4],
      ['Drop', 4, 4],
    ]);
    expect(p.sections![0].color).toBe('#ffcc00');
    // Not portable: the plugins, the stretched loop, the EQ+ automation, the scene.
    expect(codes(report)).toEqual(expect.arrayContaining(['instrument_replaced', 'plugin', 'automation', 'clip_launcher']));
    expect(codes(report)).not.toContain('warp'); // mapped to time-stretch since F23
    expect(report.items.find((i) => i.code === 'plugin')!.detail).toContain('EQ+ (VST3)');
    expect(reportLine(report.items.find((i) => i.code === 'instrument_replaced')!)).toMatch(/Surge XT \(CLAP\) → Sub Bass/);
  });
});

describe('DAWproject import: Studio One-style fixture', () => {
  it('converts seconds to beats, unrolls loops, maps EQ, compressor and sends, flattens folders', () => {
    const { project: p, samples, report } = dawprojectToProject(load('studio-one-6.dawproject'));
    expect(p.bpm).toBe(96);
    expect(p.tracks.map((t) => [t.name, t.kind])).toEqual([
      ['Drums', 'drums'],
      ['Electric Piano', 'instrument'],
      ['Vocal', 'audio'],
      ['FX Room', 'bus'],
      ['FX Delay', 'bus'],
    ]);
    const [drums, keys, vox, room, dly] = p.tracks;
    expect(drums.volume).toBeCloseTo(0.8 * Math.pow(10, -3 / 20), 3);
    expect(p.masterVolume).toBeCloseTo(0.8 * Math.pow(10, -1.5 / 20), 3);
    // 5 s at 96 BPM = 8 beats; the 2.5 s loop (4 beats) plays twice.
    const groove = p.regions.find((r) => r.trackId === drums.id)!;
    expect(groove.length).toBe(8);
    expect(groove.notes.map((n) => [n.pitch, n.start])).toEqual([
      [36, 0],
      [38, 1],
      [36, 2],
      [38, 3],
      [36, 4],
      [38, 5],
      [36, 6],
      [38, 7],
    ]);
    // playStart 0.625 s = 1 beat: the note before it is cut, the others shift.
    const chords = p.regions.find((r) => r.trackId === keys.id)!;
    expect(chords.start).toBe(4);
    expect(chords.notes.map((n) => [n.pitch, n.start])).toEqual([
      [64, 0],
      [67, 0],
      [69, 2],
    ]);
    expect(keys).toMatchObject({ instrument: 'velvet-keys', solo: true });
    expect(keys.pan).toBeCloseTo(-0.4, 3);
    expect(keys.fx?.eq).toMatchObject({ on: true, low: -4, mid: 2.5, midFreq: 1800 });
    expect(keys.fx?.comp).toMatchObject({ on: true, threshold: -20, ratio: 3, attack: 0.02, release: 0.25 });
    // Issue #17: the effect channels are return busses with the studio reverb / echo; sends are real sends.
    expect(room.busFx).toBe('reverb');
    expect(dly.busFx).toBe('delay');
    expect(keys.reverb).toBe(0);
    expect(keys.sends?.find((s) => s.to === room.id)?.level).toBeCloseTo(Math.pow(10, -6 / 20), 3);
    expect(keys.sends?.find((s) => s.to === dly.id)?.level).toBeCloseTo(Math.pow(10, -18 / 20), 3);
    expect(drums.sends).toEqual([{ to: room.id, level: expect.closeTo(Math.pow(10, -12 / 20), 3) }]);
    expect(pointsOf(keys, mix('pan'))).toEqual([
      { beat: 4, value: -1 },
      { beat: 8, value: 1 },
    ]);
    expect(vox).toMatchObject({ mute: true });
    const take = p.regions.find((r) => r.trackId === vox.id)!;
    expect(take.audio?.offset).toBeCloseTo(0.5, 3);
    expect(take.start).toBe(2);
    expect(samples.map((s) => s.name)).toEqual(['lead vocal.wav']);
    expect(p.sections?.map((s) => [s.name, s.start])).toEqual([
      ['Verse', 0],
      ['Chorus', 4],
    ]);
    const c = codes(report);
    expect(c).toEqual(expect.arrayContaining(['group', 'tempo_changes', 'instrument_replaced', 'plugin', 'audio_missing', 'fade']));
    expect(report.items.find((i) => i.code === 'group')!.detail).toBe('Rhythm Section');
    expect(report.items.filter((i) => i.code === 'plugin').map((i) => i.detail).join(' | ')).toMatch(/VintageVerb/);
    expect(keys.fx?.eq.hpf).toEqual({ on: true, hz: 40 }); // the high-pass band is imported since #18
    expect(report.items.find((i) => i.code === 'tempo_changes')!.detail).toMatch(/96–104/);
  });
});

function richProject(): { p: Project; samples: Record<string, ExportSample> } {
  commands.new_project({ name: 'Round trip', bpm: 92, key: 'Dm' });
  useStore.setState({ past: [], future: [] });
  const d = commands.add_track({ kind: 'drums', name: 'Beat' }) as unknown as unknown as { track_id: string };
  const k = commands.add_track({ kind: 'instrument', name: 'Rhodes', instrument: 'velvet-keys' }) as unknown as unknown as { track_id: string };
  const a = commands.add_track({ kind: 'audio', name: 'Vox' }) as unknown as unknown as { track_id: string };
  commands.add_drum_pattern({ track_id: d.track_id, start_bar: 1, bars: 2, pattern: { kick: 'x...x...x...x...', snare: '....x.......x...' } });
  const r = commands.add_region({ track_id: k.track_id, start_bar: 2, length_bars: 2, notes: [{ pitch: 'D4', start: 0, duration: 2, velocity: 0.6 }, { pitch: 'F4', start: 2, duration: 1.5 }] }) as { region_id: string };
  commands.add_take({ region_id: r.region_id, notes: [{ pitch: 'A4', start: 0, duration: 4 }], activate: false });
  commands.update_track({ track_id: k.track_id, volume: 0.6, pan: -0.25, reverb: 0.4, delay: 0.1, mute: true });
  commands.set_track_effects({ track_id: k.track_id, eq: { on: true, low: 3, mid: -2, high: 1.5, mid_freq: 1500 }, compressor: { on: true, threshold: -22, ratio: 3, attack: 0.02, release: 0.2, makeup: 2 } });
  commands.set_automation({ track_id: k.track_id, param: 'volume', points: [{ bar: 2, value: 0.3 }, { bar: 4, value: 0.7 }] });
  commands.set_automation({ track_id: k.track_id, param: 'pan', points: [{ bar: 2, value: -1 }, { bar: 3, value: 1 }] });
  commands.add_section({ name: 'Verse', kind: 'verse', start_bar: 1, length_bars: 2 });
  commands.add_section({ name: 'Chorus', kind: 'chorus', start_bar: 3, length_bars: 2 });
  commands.set_lyrics({ text: 'round and round we go' });
  const sampleId = 'smp_vox';
  useStore.getState().commit((x) => void x.regions.push({ id: 'rgn_vox', trackId: a.track_id, name: 'Take', start: 4, length: 4, notes: [], audio: { sampleId, offset: 0.25, gain: 1 } }));
  return { p: structuredClone(useStore.getState().project), samples: { [sampleId]: { name: 'vox take.wav', data: new Uint8Array([82, 73, 70, 70, 0, 0]), channels: 1, sampleRate: 44100, duration: 3 } } };
}

describe('DAWproject busses and returns (issues #16, #17)', () => {
  it('exports groups and returns, and another DAW\'s file reads back the same routing', () => {
    commands.new_project({ name: 'Busses', bpm: 100 });
    const a = commands.add_track({ kind: 'audio', name: 'Gtr L' }) as unknown as { track_id: string };
    const b = commands.add_track({ kind: 'audio', name: 'Gtr R' }) as unknown as { track_id: string };
    const bus = commands.add_track({ kind: 'bus', name: 'Guitars' }) as unknown as { track_id: string };
    const verb = commands.add_track({ kind: 'bus', name: 'Hall', bus_effect: 'reverb' }) as unknown as { track_id: string };
    commands.update_track({ track_id: a.track_id, output: bus.track_id, sends: [{ to: verb.track_id, level: 0.4 }] });
    commands.update_track({ track_id: b.track_id, output: bus.track_id, sends: [{ to: verb.track_id, level: 0.25, pre: true }] });
    expect(() => commands.update_track({ track_id: bus.track_id, output: bus.track_id })).toThrow();
    expect(() => commands.update_track({ track_id: a.track_id, output: a.track_id })).toThrow(/not a bus/);
    const p = structuredClone(useStore.getState().project);
    const files = unzipSync(projectToDawproject(p, {}).zip);
    const xml = strFromU8(files['project.xml']);
    expect(xml).toMatch(/role="submix"/);
    expect(xml).toMatch(/role="effect"/);
    delete files[OPENBAND_JSON];
    const { project: q } = dawprojectToProject(zipSync(files));
    const byName = (n: string) => q.tracks.find((t) => t.name === n)!;
    expect(byName('Guitars')).toMatchObject({ kind: 'bus' });
    expect(byName('Hall')).toMatchObject({ kind: 'bus', busFx: 'reverb' });
    expect(byName('Gtr L').output).toBe(byName('Guitars').id);
    expect(byName('Gtr R').sends).toEqual([{ to: byName('Hall').id, level: 0.25, pre: true }]);
    expect(byName('Gtr L').sends?.[0].level).toBeCloseTo(0.4, 3);
    // Deleting a bus sends its tracks back to the master.
    commands.delete_track({ track_id: bus.track_id });
    expect(useStore.getState().project.tracks.find((t) => t.id === a.track_id)?.output).toBeUndefined();
  });
});

describe('DAWproject export and round trip', () => {
  it('OpenBand → DAWproject → OpenBand is exact', () => {
    const { p, samples } = richProject();
    const { zip, report } = projectToDawproject(p, samples);
    expect(report.map((r) => r.detail)).toEqual(expect.arrayContaining(['lyrics', 'alternative takes (the active one is exported)']));
    const back = dawprojectToProject(zip);
    expect(back.report.lossless).toBe(true);
    expect(canonicalJSON(back.project, { includeMeta: true })).toBe(canonicalJSON(p, { includeMeta: true }));
    expect(back.samples.map((s) => [s.ref, s.name, s.data.length])).toEqual([['smp_vox', 'vox take.wav', 6]]);
  });

  it('read back without openband.json (as another DAW would see it): the portable parts survive', () => {
    const { p, samples } = richProject();
    const files = unzipSync(projectToDawproject(p, samples).zip);
    delete files[OPENBAND_JSON];
    const { project: q, report } = dawprojectToProject(zipSync(files));
    expect(report.lossless).toBe(false);
    expect(report.items.filter((i) => i.code !== 'export_skipped')).toEqual([]); // nothing foreign to report
    expect(q.bpm).toBe(92);
    expect(q.tracks.map((t) => [t.name, t.kind])).toEqual(p.tracks.map((t) => [t.name, t.kind]));
    const k = q.tracks.find((t) => t.name === 'Rhodes')!;
    const k0 = p.tracks.find((t) => t.name === 'Rhodes')!;
    expect(k).toMatchObject({ mute: true, instrument: 'velvet-keys' });
    expect(k.volume).toBeCloseTo(k0.volume, 3);
    expect(k.pan).toBeCloseTo(k0.pan, 3);
    expect(k.reverb).toBeCloseTo(k0.reverb, 3);
    expect(k.delay).toBeCloseTo(k0.delay, 3);
    expect(k.fx?.eq).toMatchObject({ on: true, low: 3, mid: -2, high: 1.5, midFreq: 1500 });
    expect(k.fx?.comp).toMatchObject({ on: true, threshold: -22, ratio: 3, makeup: 2 });
    expect(pointsOf(k, mix('volume'))?.map((x) => [x.beat, +x.value.toFixed(3)])).toEqual(pointsOf(k0, mix('volume'))!.map((x) => [x.beat, +x.value.toFixed(3)]));
    expect(pointsOf(k, mix('pan'))).toEqual(pointsOf(k0, mix('pan'))!);
    const notesOf = (pr: Project, name: string) => pr.regions.filter((r) => r.trackId === pr.tracks.find((t) => t.name === name)!.id).flatMap((r) => r.notes.map((n) => [r.start + n.start, n.pitch, n.duration, +n.velocity.toFixed(2)])).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const name of ['Beat', 'Rhodes']) expect(notesOf(q, name)).toEqual(notesOf(p, name));
    expect(q.sections?.map((s) => [s.name, s.start, s.length])).toEqual(p.sections!.map((s) => [s.name, s.start, s.length]));
    const vox = q.regions.find((r) => r.audio)!;
    expect(vox).toMatchObject({ start: 4, length: 4 });
    expect(vox.audio!.offset).toBeCloseTo(0.25, 3);
  });

  it('the exported project.xml is valid against the official XSD', () => {
    const { p, samples } = richProject();
    const xml = strFromU8(unzipSync(projectToDawproject(p, samples).zip)['project.xml']);
    let hasXmllint = true;
    try {
      execFileSync('xmllint', ['--version'], { stdio: 'ignore' });
    } catch {
      hasXmllint = false;
    }
    if (hasXmllint) {
      const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ob-dawp-')), 'project.xml');
      fs.writeFileSync(f, xml);
      const out = execFileSync('xmllint', ['--noout', '--schema', SCHEMA, f], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      expect(out).toBe('');
    } else {
      // Structural check: the elements and order the schema requires.
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      const root = doc.documentElement!;
      expect(root.tagName).toBe('Project');
      expect(root.getAttribute('version')).toBe('1.0');
      const order = Array.from(root.childNodes).filter((n) => n.nodeType === 1).map((n) => (n as Element).tagName);
      expect(order).toEqual(['Application', 'Transport', 'Structure', 'Arrangement', 'Scenes']);
    }
  });
});

// G8.9: VST3 / CLAP / AU devices with their state, when the plugin is installed on this computer.
import { stateToVstPreset, vstPresetToState } from './vstpreset';
import type { NativePluginInfo } from '../../audio/native';
import { emptyProject, makeTrack } from '../../store';

describe('DAWproject and native plugins (G8.9)', () => {
  const surge: NativePluginInfo = { format: 'clap', id: 'org.surge-synth-team.surge-xt', name: 'Surge XT', vendor: 'Surge Synth Team', version: '1.3.4', description: '', features: ['instrument', 'synthesizer'], kind: 'instrument', path: '/Library/Audio/Plug-Ins/CLAP/Surge XT.clap' };
  const eq: NativePluginInfo = { format: 'vst3', id: 'ABCDEF019182FAEB4B4D4B4B4B4B4B4B', name: 'EQ+', vendor: 'Bitwig', version: '1.0', description: 'Fx|EQ', features: ['audio-effect'], kind: 'effect', path: '/Library/Audio/Plug-Ins/VST3/EQ+.vst3' };

  it('a .vstpreset carries the component and the controller state, both ways', () => {
    const state = new Uint8Array([8, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9]);
    const file = stateToVstPreset(eq.id, state);
    expect(strFromU8(file.subarray(0, 4))).toBe('VST3');
    expect(vstPresetToState(file)).toEqual({ classId: eq.id, state });
    expect(vstPresetToState(new Uint8Array(10))).toBeNull();
  });

  it('a Bitwig project with an installed CLAP: the plugin loads with the state of its preset file', () => {
    const files = unzipSync(load('bitwig-5.dawproject'));
    const preset = new Uint8Array([0x53, 0x75, 0x72, 0x67, 0x65, 1, 2, 3, 250]);
    files['plugins/d19b1f6e-bbb6-42fe-a6c9-54b41d97a05d.clap-preset'] = preset;
    const { project, report } = dawprojectToProject(zipSync(files), [surge]);
    const bass = project.tracks.find((t) => t.name === 'Bass')!;
    const inst = project.instruments!.find((i) => i.id === bass.instrument)!;
    expect(inst).toMatchObject({ source: 'native', format: 'clap', name: 'Surge XT', native: { id: surge.id, path_hint: surge.path } });
    expect(Buffer.from(inst.native!.state_b64!, 'base64')).toEqual(Buffer.from(preset));
    // Not replaced by a preset, but EQ+ (not installed here) is still reported.
    expect(report.items.some((i) => i.code === 'instrument_replaced' && i.track === 'Bass')).toBe(false);
    expect(report.items.some((i) => i.code === 'plugin' && /EQ\+/.test(i.detail ?? ''))).toBe(true);
    // Without Surge XT installed: replaced, as before.
    const without = dawprojectToProject(zipSync(files)).project;
    expect(without.instruments?.some((i) => i.source === 'native') ?? false).toBe(false);
  });

  it('OpenBand → DAWproject → another DAW → OpenBand keeps native plugins and their state', () => {
    const p = emptyProject();
    p.instruments = [{ id: 'nat_s', name: 'Surge XT', kind: 'instrument', source: 'native', zones: [], attack: 0, release: 0, format: 'clap', native: { id: surge.id, vendor: surge.vendor, version: surge.version, path_hint: surge.path, state_b64: Buffer.from('surge-state').toString('base64') } }];
    const t = makeTrack(p, 'instrument', undefined, 'Synth');
    t.instrument = 'nat_s';
    t.fx = { amp: { on: false, drive: 0, tone: 0, level: 0.7 }, eq: { on: false, low: 0, mid: 0, high: 0, midFreq: 1000 }, comp: { on: false, threshold: -18, ratio: 4, attack: 0.01, release: 0.18, makeup: 0 }, plugins: [{ id: 'fx1', url: '', name: 'EQ+', on: false, format: 'vst3', native: { id: eq.id, vendor: eq.vendor, version: eq.version, path_hint: eq.path, state_b64: Buffer.from([4, 0, 0, 0, 7, 7, 7, 7, 1, 2]).toString('base64') } }] };
    p.tracks = [t];
    const { zip, report } = projectToDawproject(p, {});
    expect(report.filter((i) => /plugin/.test(i.detail ?? ''))).toEqual([]);
    const files = unzipSync(zip);
    const xml = strFromU8(files['project.xml']);
    expect(xml).toMatch(/<ClapPlugin deviceID="org\.surge-synth-team\.surge-xt"[^>]*deviceRole="instrument"/);
    expect(xml).toMatch(/<Vst3Plugin deviceID="ABCDEF019182FAEB4B4D4B4B4B4B4B4B"[^>]*deviceRole="audioFX"/);
    expect(Object.keys(files).filter((f) => f.startsWith('plugins/')).sort()).toEqual([`plugins/${t.id}_fx1.vstpreset`, `plugins/${t.id}_inst.clap-preset`]);
    // As another DAW would save it: no openband.json.
    delete files[OPENBAND_JSON];
    const back = dawprojectToProject(zipSync(files), [surge, eq]).project;
    const bt = back.tracks[0];
    const bi = back.instruments!.find((i) => i.id === bt.instrument)!;
    expect(Buffer.from(bi.native!.state_b64!, 'base64').toString()).toBe('surge-state');
    expect(bt.fx!.plugins![0]).toMatchObject({ name: 'EQ+', format: 'vst3', on: false, native: { id: eq.id, state_b64: t.fx.plugins![0].native!.state_b64 } });
  });
});

describe('DAWproject import: a channel EQ with nothing to do (issue #18)', () => {
  const projectXml = (eq: string) => `<?xml version="1.0" encoding="UTF-8"?>
<Project version="1.0"><Application name="Cubase" version="14"/>
<Transport><Tempo unit="bpm" value="120"/><TimeSignature numerator="4" denominator="4"/></Transport>
<Structure>
  <Track contentType="audio" id="t1" name="Gtr"><Channel role="regular" id="c1" destination="m"><Devices>${eq}</Devices><Volume unit="decibel" value="0"/></Channel></Track>
  <Channel role="master" id="m"><Volume unit="decibel" value="0"/></Channel>
</Structure><Arrangement id="a"><Lanes timeUnit="beats" id="l"/></Arrangement></Project>`;
  const load1 = (eq: string) => dawprojectToProject(zipSync({ 'project.xml': new TextEncoder().encode(projectXml(eq)) })).project.tracks[0];

  it('stays bypassed with its mid centred when every band is flat or switched off', () => {
    const t = load1(`<Equalizer deviceName="Channel EQ" deviceRole="audioFX" id="e"><Enabled value="true"/>
      <Band type="lowShelf"><Freq unit="hertz" value="100"/><Gain unit="decibel" value="0"/></Band>
      <Band type="bell"><Freq unit="hertz" value="250"/><Gain unit="decibel" value="-6"/><Enabled value="false"/></Band>
      <Band type="bell"><Freq unit="hertz" value="1500"/><Gain unit="decibel" value="0"/></Band>
      <Band type="highShelf"><Freq unit="hertz" value="8000"/><Gain unit="decibel" value="0"/></Band></Equalizer>`);
    expect(t.fx?.eq.on ?? false).toBe(false);
    expect(t.fx?.eq.mid ?? 0).toBe(0);
    expect(t.fx?.eq.midFreq ?? 1000).toBe(1000);
  });

  it('is on, with the strongest bell as the mid and the others as extra bands, when it does something', () => {
    const t = load1(`<Equalizer deviceName="Channel EQ" deviceRole="audioFX" id="e">
      <Band type="bell"><Freq unit="hertz" value="400"/><Gain unit="decibel" value="-2"/><Q unit="linear" value="2"/></Band>
      <Band type="bell"><Freq unit="hertz" value="3000"/><Gain unit="decibel" value="4"/></Band>
      <Band type="highPass"><Freq unit="hertz" value="80"/></Band></Equalizer>`);
    expect(t.fx?.eq).toMatchObject({ on: true, mid: 4, midFreq: 3000, low: 0, high: 0, hpf: { on: true, hz: 80 }, bands: [{ hz: 400, gain: -2, q: 2 }] });
  });

  it('a switched-off EQ device stays off', () => {
    const t = load1(`<Equalizer deviceName="EQ" deviceRole="audioFX" id="e"><Enabled value="false"/>
      <Band type="bell"><Freq unit="hertz" value="400"/><Gain unit="decibel" value="-9"/></Band></Equalizer>`);
    expect(t.fx?.eq.on ?? false).toBe(false);
  });
});

describe('DAWproject import: Cubase-style trims, groups and FX channels (issues #27, #28, #29)', () => {
  // 120 BPM: 1 beat = 0.5 s. A 20 s recording (40 beats) on each track, trimmed as Cubase writes it: an outer clip
  // whose playStart and duration cut the inner clip that holds the whole file.
  const wav = new Uint8Array([82, 73, 70, 70]);
  const tracks = Array.from({ length: 20 }, (_, i) => i + 1);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Project version="1.0"><Application name="Cubase" version="14"/>
<Transport><Tempo unit="bpm" value="120"/><TimeSignature numerator="4" denominator="4"/></Transport>
<Structure>
${tracks.map((i) => `  <Track contentType="audio" id="t${i}" name="Track ${i}"><Channel role="regular" id="c${i}" destination="${i <= 2 ? 'grp' : 'm'}"><Volume unit="decibel" value="0"/>${i === 1 ? '<Sends><Send destination="fx" type="post"><Volume unit="linear" value="0.5"/></Send></Sends>' : ''}</Channel></Track>`).join('\n')}
  <Channel role="submix" id="grp" name="Drums Group" destination="m"><Volume unit="decibel" value="-6"/></Channel>
  <Channel role="effect" id="fx" name="FX 1-REVerence" destination="m"><Devices><Vst3Plugin deviceName="REVerence" deviceRole="audioFX" id="rv"/></Devices><Volume unit="decibel" value="0"/></Channel>
  <Channel role="master" id="m"><Volume unit="decibel" value="0"/></Channel>
</Structure>
<Arrangement id="a"><Lanes timeUnit="beats" id="l">
${tracks.map((i) => `  <Lanes track="t${i}" id="l${i}"><Clips id="cl${i}">
    <Clip time="${i === 16 ? 2 : 8}" duration="${i === 16 ? 4 : 8}" playStart="${i === 16 ? 12 : 16}" contentTimeUnit="beats" name="Take ${i}">
      <Clips id="in${i}"><Clip time="0" duration="40" playStart="0" contentTimeUnit="seconds"><Audio channels="2" duration="20" sampleRate="48000" id="au${i}"><File path="audio/take${i}.wav"/></Audio></Clip></Clips>
    </Clip></Clips></Lanes>`).join('\n')}
</Lanes></Arrangement></Project>`;
  const files: Record<string, Uint8Array> = { 'project.xml': new TextEncoder().encode(xml) };
  for (const i of tracks) files[`audio/take${i}.wav`] = wav;
  let p: Project;
  beforeAll(() => void (p = dawprojectToProject(zipSync(files)).project));

  it('a trimmed clip keeps only what was left, where it was (#29)', () => {
    const r = p.regions.find((x) => x.trackId === p.tracks.find((t) => t.name === 'Track 1')!.id)!;
    // Outer clip at beat 8 for 8 beats, from beat 16 of its content: 8 s into the file.
    expect([r.start, r.length, r.audio!.offset]).toEqual([8, 8, 8]);
  });

  it('no clip starts before the song (#28): a long trimmed head is cut, not moved before bar 1', () => {
    expect(p.regions.every((r) => r.start >= 0)).toBe(true);
    const r = p.regions.find((x) => x.trackId === p.tracks.find((t) => t.name === 'Track 16')!.id)!;
    expect([r.start, r.length, r.audio!.offset]).toEqual([2, 4, 6]);
    expect(p.regions).toHaveLength(20);
  });

  it('group and FX channels written as bare channels become a group bus and a return (#27)', () => {
    const group = p.tracks.find((t) => t.name === 'Drums Group')!;
    const fx = p.tracks.find((t) => t.name === 'FX 1-REVerence')!;
    expect(group.kind).toBe('bus');
    expect(fx).toMatchObject({ kind: 'bus', busFx: 'reverb' });
    expect(group.volume).toBeCloseTo(0.8 * Math.pow(10, -6 / 20), 3);
    const t1 = p.tracks.find((t) => t.name === 'Track 1')!;
    expect(t1.output).toBe(group.id);
    expect(p.tracks.find((t) => t.name === 'Track 2')!.output).toBe(group.id);
    expect(p.tracks.find((t) => t.name === 'Track 3')!.output).toBeUndefined();
    expect(t1.sends).toEqual([{ to: fx.id, level: 0.5 }]);
  });
});
