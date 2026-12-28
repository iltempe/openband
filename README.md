# OpenBand

🇬🇧 English · 🇮🇹 [Italiano](README.it.md) · 🌐 **[Website](https://www.openband.it)** · 💡 [Suggest a feature](https://www.openband.it/contribute.html)

**An open-source, GarageBand-style music studio that runs in your browser — and that your AI can play too, through the Model Context Protocol (MCP).**

![OpenBand playing a song](docs/demo.gif)

Ask your AI (Claude, ChatGPT, Gemini, or a local model) *“make a lo-fi beat at 82 BPM in D minor with drums, bass and Rhodes, then loop it”* and watch the tracks, notes and mixer move in real time. Or just play: tracks, piano roll, step sequencer, 15 synthesized instruments, mixer, effects, plugins, microphone recording.

## ✦ New: Song code

**Write the song as a few lines of text, and hear every change on the next bar.** One part per line; each line becomes a real track you can mix, edit and export. Open the **Code** tab in the [studio](https://iltempe.github.io/openband/), press **Example**, then **Live**:

```js
song({ title: "Night drive", bpm: 96, key: "Am", bars: 8 })

kick  = drums("bd ~ ~ bd ~ ~ bd ~").sound("808")
snare = drums("~ sd ~ sd")
hats  = drums("hh(5,8)").gain(0.6).from(0.3)
bass  = note("<[a1 a1 a2 a1] [f1 f1 f2 f1] [c2 c2 c3 c2] [g1 g1 g2 g1]>").sound("sub-bass")
keys  = chord("<Am7 Fmaj7 C G>").sound("velvet-keys").gain(0.7)
lead  = note("<[e5 ~ c5 a4] [d5 ~ c5 ~]>").sound("neon-lead").bars("5-8").from(0.6)
```

- **Patterns in one line**: `~` rest, `[a b]` group, `<a b>` one per bar, `a*4` repeat, `hh(5,8)` Euclidean rhythm.
- **Live, without stopping**: while the song plays, changes land on the next bar, in time. A typo marks its line and the last good version keeps playing.
- **One intensity slider** brings the layers written with `.from(x)` in and out, from a quiet verse to the full drop.
- **Your AI writes it too** (`set_song_code`, `get_song_code`, `set_intensity`): ask for a song, get code you can read and change. The code is never run as JavaScript: OpenBand's own parser reads it, so pasting code from a chat is safe.

<img src="docs/song-code.png" alt="The Code tab: a song written as a few lines, with its tracks above" width="720">

## Get started

Pick the way that suits you. None of them needs a clone or a build.

| | You have | Do this |
|---|---|---|
| 🎹 **Just try it** | a browser | Open the **[live demo](https://iltempe.github.io/openband/)** and press **🎲 Surprise me** |
| 🖥 **Desktop app** | macOS, Windows or Linux | **[Download it](docs/DESKTOP.md#download)**: the studio in its own window, connected to Claude in one click |
| 🤖 **Claude Desktop** | Claude Desktop | **[⬇ Download openband.mcpb](https://github.com/iltempe/openband/releases/latest/download/openband.mcpb)**, double-click it, choose *Install* |
| 💻 **Claude Code, Cursor, VS Code** | [Node 18+](https://nodejs.org) | Run the command below |
| 🔑 **An AI of your choice** | a browser | [Demo](https://iltempe.github.io/openband/) → **AI** panel → *AI model*: Claude, OpenAI, Gemini with your key, or a free model on your computer with Ollama |

**The command** (Claude Code, Cursor, VS Code, or Claude Desktop without the extension) — it finds the AI clients on your computer and adds OpenBand to them, asking first and keeping a backup of each file it changes:

```bash
npx -y --allow-remote=all https://github.com/iltempe/openband/releases/latest/download/openband.tgz setup
```

Then restart your AI client and ask it for a song: the studio opens in your browser by itself. Prefer to do it by hand? For Claude Code it is `claude mcp add openband -- npx -y --allow-remote=all https://github.com/iltempe/openband/releases/latest/download/openband.tgz mcp`; the JSON for other clients is in [docs/CONNECT.md](docs/CONNECT.md). The same command without `setup` just opens the studio, and with `doctor` checks that everything is in place.

> **Why not `npx openband`?** The npm name `openband` belongs to someone else, so OpenBand is installed from its GitHub Releases. `--allow-remote=all` lets npm 12 (Node 26) download a package from a URL; older npm versions ignore it.

**Any AI.** In the page the chat runs Claude, OpenAI's models, Gemini or a local model with Ollama, with the same tools MCP clients get; the key stays in your browser and requests go straight to the provider. Over MCP, OpenBand works with Claude Desktop, Claude Code, Codex, Gemini CLI, Hermes Agent, Cursor, VS Code, claude.ai and ChatGPT's developer mode: see **[docs/AI-MODELS.md](docs/AI-MODELS.md)**.

## Your first song

1. **Start from music.** On the first screen press **🎲 Surprise me** (an 8-bar loop with drums and bass, no AI needed), **🎤 Hum an idea** (sing 4 bars, get a melody with chords and a beat) or pick one of 8 *Example songs*. A 5-step tour shows you around, and `?` lists every shortcut.
2. **Ask your AI.** Try:
   > Make a lo-fi beat at 82 BPM in D minor with drums, bass and Rhodes, then start the loop.

   > Add a warm tube overdrive to the bass and a wide reverb to the pad, then open the overdrive so I can tweak it.

   > Give me 4 bass lines as takes and start a blind test.
3. **Change anything by hand.** Drag regions, edit notes in the piano roll (**E**), mix (**X**), add effects (**F**). Everything the AI did for one request is a single undo step.
4. **Keep it.** Your songs are saved in the browser as you go. Export a **WAV**, a **MIDI** file, a `.dawproject` for Bitwig, Studio One or Cubase, or a `.openband` file with your sounds inside.

<img src="docs/welcome.png" alt="Welcome screen: Surprise me, Hum an idea, Ask the AI, Open a file" width="640">

## What it does

- **A complete small studio**: instrument, drum and audio tracks, piano roll, step sequencer, mixer with sends, effects (amp, EQ, compressor), automation of any parameter, open-standard [WAM](https://www.webaudiomodules.com) plugins, your own samples and SoundFonts, MIDI controllers and musical typing.
- **Mix and master in one gesture** (Mix Pilot): pick a genre and a platform; OpenBand balances, EQs, pans, sidechains and masters the song to Spotify's −14 LUFS (or Apple, YouTube, club, CD), every change explained, dosed with one knob, then exports masters, stems and instrumental in one zip. See [Mixing](docs/MIXING.md).
- **The Cassette**: burn your songs to a tape anyone can play from a phone, encrypted, with its own player and no server of ours ([guide](docs/CASSETTE.md)).
- **A rehearsal Box**: a computer left on in the room records every rehearsal by itself and turns it into versions of your song ([guide](docs/BOX.md)).
- **The AI plays, listens and explains**: 227 MCP tools to compose, arrange, mix and export; `analyze_mix` measures loudness, balance and masking and suggests fixes; *Explain* pins comments to the song; a drummer that follows your sections.
- **Create a part in words** (✦ on any track): *“funk drums”*, *“arpeggiated piano”* — OpenBand's own engines, the models on your computer (ACE-Step, HeartMuLa, DiffSinger, your ComfyUI workflows, any local model server) or **your own account** with ElevenLabs Music, Mureka, Stable Audio or Google Lyria play it, fitted to the song's tempo, key and bars, with a ledger of who played what. Your keys stay on your computer. See [Ensemble](docs/ENSEMBLE.md).
- **Jam with the AI**: play a phrase and it answers on the next bar, as ghost notes you can keep — or jam live with Magenta RealTime 2 on your computer, on the beat, and keep the take.
- **Release and protect it**: a licence chooser that checks every sample, loop and engine in the song, the Release Kit (FLAC master, cover, credits with the AI-use statement, synced lyrics), the video for YouTube, one-click publishing to SoundCloud, YouTube, Mixcloud, Funkwhale, the Internet Archive and Wikimedia Commons with your accounts, and a Bitcoin timestamp (OpenTimestamps) that proves the song existed — and how much of it is human. See [Publishing](docs/PUBLISHING.md) and [Protect](docs/PROTECT.md).
- **Your plugins** (desktop app): the CLAP, VST3 and Audio Unit instruments and effects on your computer, each in its own process; heavy ones get time to load, and when one stalls OpenBand says why (an activation window, the wrong CPU).
- **Record like a studio**: microphone or interface, several inputs at once, punch-in with pre-roll, takes and comping, blind A/B tests, flub markers, hum-to-MIDI.
- **Never lose work**: versions and branches like git for songs (with merge and a compare view), a 30-day time machine and crash recovery.
- **Play together**: share a link and edit the same song live, with the AI as the third musician.
- **Works offline** once installed as an app (Chrome/Edge: *Install OpenBand*; Safari: *Add to Dock*), in English and Italian.

**→ [All the features](docs/FEATURES.md)** · [all the MCP tools](docs/MCP-TOOLS.md)

| Arrangement and mixer | Chat with Claude in the page | Versions and compare view |
|---|---|---|
| ![Mixer with effects on two tracks](docs/mixer.png) | ![Chatting with Claude inside the studio](docs/chat.png) | ![Versions panel with branches and the compare view](docs/versions.png) |
| **Piano roll** | **What the AI hears** | **Loops and drummer** |
| ![Piano roll](docs/editor.png) | ![Analysis panel](docs/analysis.png) | ![Loops tab, a drummer part and loops in the song](docs/loops.png) |

## Shortcuts

| Key | Action |
|---|---|
| Space / Enter | Play/Stop · Back to start |
| R · C · M | Record · Cycle · Metronome |
| K | Musical typing (Esc to close) |
| Y · B · E · X · F · N | Library · Smart Controls · Editor · Mixer · Effects · Analysis |
| ⌘Z / ⇧⌘Z | Undo / Redo |
| ? | All keyboard shortcuts |

## More

- **[Desktop app](docs/DESKTOP.md)**: downloads, first opening, connecting your AI apps, building it.
- **[Any AI](docs/AI-MODELS.md)**: Claude, ChatGPT / OpenAI, Gemini, Ollama and other local models.
- **[Connect an AI](docs/CONNECT.md)**: how it works, every client, pairing the online demo with your computer, environment variables, troubleshooting.
- **[Host your own](docs/SELF-HOSTING.md)**: Netlify, Vercel, Cloudflare, GitHub Pages, Docker; rooms on your network; OpenBand as a claude.ai connector (also from your phone).
- **[Ensemble](docs/ENSEMBLE.md)**: create parts with engines, add your own models, your licence and privacy policy, the contribution ledger.
- **[Open Music Engine Profile](omep/README.md)**: the open standard that lets any music model play in OpenBand (or any studio), with its conformance suite.
- **[Development](docs/DEVELOPMENT.md)**: build from source, tests, code structure. Changes: [CHANGELOG.md](CHANGELOG.md).
- Something wrong? In the studio, *⋯ → Diagnostics → Report a problem* opens a pre-filled issue (nothing from your songs, never your keys).

OpenBand is a *clean-room* implementation: it reproduces the workflow of a consumer DAW with code and sounds written from scratch, and contains no Apple code, samples, loops or artwork — every instrument is synthesized in real time. Contributions are welcome: open an issue or a pull request. If you like the project, a ⭐ helps others find it.

## License

MIT. “GarageBand” is a trademark of Apple Inc.; OpenBand is an independent project, not affiliated with or endorsed by Apple.
