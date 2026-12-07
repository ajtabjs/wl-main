# Sound credits

The recorded sounds in this folder come from [Freesound](https://freesound.org), found through
[Openverse](https://openverse.org). Each licence was checked on the sound's Freesound page on 2026-11-04.
The sources are Freesound's high-quality Ogg Vorbis previews.

Processing applied to every file (on top of what each entry lists):
mixed down to mono, 44.1 kHz, DC offset removed, short fade-in and fade-out at the cut points so nothing clicks
(the ambience loop is crossfaded instead),
level set (short effects peak at about -3 dBFS or lower, matched by loudness; the ambience sits at about -30 LUFS),
then encoded as MP3 (128 kbps; ambience 64 kbps).

## Synthesized for Minellion

Added 2026-11-12, when the louder recorded effects were replaced. These are synthesized, not recordings: every sample
is computed, with no recorded audio inside, then converted to mono MP3. No licence or credit needed.

| File | Sound | Notes |
|---|---|---|
| note-c4.mp3, note-c5.mp3, note-c6.mp3 | a dry wooden marimba note (C4, C5, C6) | one per block dug, up a C major pentatonic scale |
| bell-c5.mp3, bell-c6.mp3 | a celesta note (C5, C6) | the tier reveals, played as arpeggios |
| glock-c6.mp3 | a glockenspiel note (C6) | sparkle on top of the rarest reveals |
| chime-up.mp3 | four chime notes up a pentatonic scale | reaching a new layer |
| tick.mp3 | a mid-band wooden knock | the last seconds of the timer |
| click.mp3 | a soft rounded pop | buttons |
| wrong.mp3 | a round falling "boop" | an answer that does not count yet |
| clink.mp3 | a soft contact and a small snap | the pickaxe bouncing off (no points) |

## Music

music.mp3: "Gymnopédie No. 1" by Erik Satie (1888), public domain. The notes come from the Mutopia Project edition
(https://www.mutopiaproject.org/ftp/SatieE/gymnopedie_1/), typeset by Evin Robertson from the Dover edition and placed
in the public domain by the typesetter. Transposed to C major and played on synthesized instruments by
tools/music/make_music.py; no recording is used.

party-music.mp3: "Hot Potato Race", made for Minellion: the Potato Party music, played in games only.

## Public domain (CC0, credited as a courtesy)

The Potato Party sounds (party-click to win-fanfare, added 2026-12-04) are all recordings. Their licences were checked on each Freesound page on 2026-12-04. They are mono, 44.1 kHz, with a 40 Hz high-pass, and levelled to about -17 LUFS where long enough to measure (peaks at -3.3 dBFS or lower). The game plays several of them at other pitches (fuse-hiss at half speed, boom1 to boom4 at 0.7 and 1.6 speed, and so on).

| File | Title | Author | Source | Licence | Changes |
|---|---|---|---|---|---|
| dig1.mp3 | Stone Impact Rubble Debris 9 | [Sheyvan](https://freesound.org/people/Sheyvan) | https://freesound.org/people/Sheyvan/sounds/569505 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | First 0.22 s only (the impact). Debris tail removed with a 90 ms fade-out. 70 Hz high-pass, -4 dB high shelf above 6 kHz |
| dig2.mp3 | Stone Impact Rubble Debris 14 | [Sheyvan](https://freesound.org/people/Sheyvan) | https://freesound.org/people/Sheyvan/sounds/569510 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Same as dig1 (first 0.215 s) |
| dig3.mp3 | Stone Impact Rubble Debris 4 | [Sheyvan](https://freesound.org/people/Sheyvan) | https://freesound.org/people/Sheyvan/sounds/569500 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Same as dig1 (first 0.22 s) |
| drop.mp3 | Backwards Whoosh | [SlavicMagic](https://freesound.org/people/SlavicMagic) | https://freesound.org/people/SlavicMagic/sounds/446010 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.04-0.64 s (0.6 s), 30 ms fade-in, 40 ms fade-out |
| ambience.mp3 (bed) | Ambiance_Atmosphere_Cave_Loop_Stereo.ogg | [Nox_Sound](https://freesound.org/people/Nox_Sound) | https://freesound.org/people/Nox_Sound/sounds/553080 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 4-36 s used as the bed of a mix (see below) |
| ambience.mp3 (drips) | G53-16-Water Drip.wav | [craigsmith](https://freesound.org/people/craigsmith) | https://freesound.org/people/craigsmith/sounds/438826 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 6-38 s turned down 10 dB from its original level and mixed over the bed |
| party-click.mp3 | Lego Click (short) | [ImmergoMedia](https://freesound.org/people/ImmergoMedia) | https://freesound.org/people/ImmergoMedia/sounds/670000 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.00-0.13 s (0.13 s), 5 ms fade-in, 40 ms fade-out |
| count-tick.mp3 | found woodstick 1.wav | [apinasaundi](https://freesound.org/people/apinasaundi) | https://freesound.org/people/apinasaundi/sounds/405656 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.00-0.22 s (0.22 s), 5 ms fade-in, 70 ms fade-out |
| turn-ping.mp3 | bell ding 1.wav | [5ro4](https://freesound.org/people/5ro4) | https://freesound.org/people/5ro4/sounds/611113 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.05-0.80 s (0.75 s), 5 ms fade-in, 300 ms fade-out |
| prompt-pluck.mp3 | Celtic Harp C5.wav | [tarane468](https://freesound.org/people/tarane468) | https://freesound.org/people/tarane468/sounds/347626 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.00-0.90 s (0.9 s), 5 ms fade-in, 250 ms fade-out |
| join-blip.mp3 | Suction Pop | [BendyBoi](https://freesound.org/people/BendyBoi) | https://freesound.org/people/BendyBoi/sounds/523687 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.00-0.19 s (0.19 s), 5 ms fade-in, 20 ms fade-out |
| xp-orb.mp3 | Child's Xylophone 1 | [AntumDeluge](https://freesound.org/people/AntumDeluge) | https://freesound.org/people/AntumDeluge/sounds/188040 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.00-0.55 s (0.55 s), 5 ms fade-in, 200 ms fade-out |
| party-levelup.mp3 | Multi-sounding jingle bells 001 - Fast | [Wastefield](https://freesound.org/people/Wastefield) | https://freesound.org/people/Wastefield/sounds/691047 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.50-2.30 s (1.8 s), 5 ms fade-in, 500 ms fade-out |
| reject1.mp3, reject2.mp3, reject3.mp3 | Three dull thumps with hammer | [Mafon2](https://freesound.org/people/Mafon2) | https://freesound.org/people/Mafon2/sounds/264879 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | The three thumps, one per file (reject1: 0.36-0.85 s; reject2: 1.22-1.75 s; reject3: 2.22-2.76 s), 5 ms fade-in, 120 ms fade-out, light compression and a limiter to raise the level |
| fuse-hiss.mp3 | Firework Fuse | [Joblez](https://freesound.org/people/Joblez) | https://freesound.org/people/Joblez/sounds/646928 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 15.00-18.00 s (3 s), 30 ms fade-in, 60 ms fade-out |
| boom1.mp3 | Firework Explosion 1 | [deleted_user_3544904](https://freesound.org/people/deleted_user_3544904) | https://freesound.org/people/deleted_user_3544904/sounds/212678 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.01-1.83 s (1.82 s), 5 ms fade-in, 200 ms fade-out |
| boom2.mp3 | explosion.2.wav | [alienbomb](https://freesound.org/people/alienbomb) | https://freesound.org/people/alienbomb/sounds/39069 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.01-1.83 s (1.82 s), 5 ms fade-in, 200 ms fade-out |
| boom3.mp3 | fireworkblast.wav | [nfrae](https://freesound.org/people/nfrae) | https://freesound.org/people/nfrae/sounds/167242 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.09-1.05 s (0.97 s), 5 ms fade-in, 200 ms fade-out |
| boom4.mp3 | Musket Explosion | [Willlewis](https://freesound.org/people/Willlewis) | https://freesound.org/people/Willlewis/sounds/244345 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.01-1.09 s (1.08 s), 5 ms fade-in, 200 ms fade-out |
| hit1.mp3 | sfx_snowball_hit-01.wav | [bajko](https://freesound.org/people/bajko) | https://freesound.org/people/bajko/sounds/378057 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.01-0.75 s (0.74 s), 5 ms fade-in, 150 ms fade-out, light compression and a limiter to raise the level |
| hit2.mp3 | sfx_snowball_hit-02.wav | [bajko](https://freesound.org/people/bajko) | https://freesound.org/people/bajko/sounds/378059 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.03-0.70 s (0.67 s), 5 ms fade-in, 150 ms fade-out, light compression and a limiter to raise the level |
| hit3.mp3 | sfx_snowball_hit-03.wav | [bajko](https://freesound.org/people/bajko) | https://freesound.org/people/bajko/sounds/378058 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.02-0.58 s (0.55 s), 5 ms fade-in, 120 ms fade-out, light compression and a limiter to raise the level |
| storm-rumble.mp3 | thunder rumble 1.wav | [FenrirFangs](https://freesound.org/people/FenrirFangs) | https://freesound.org/people/FenrirFangs/sounds/234736 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.00-7.00 s (7 s), 30 ms fade-in, 800 ms fade-out |
| win-fanfare.mp3 | TaDa!.aif | [jimhancock](https://freesound.org/people/jimhancock) | https://freesound.org/people/jimhancock/sounds/256128 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Cut to 0.40-5.40 s (5 s), 5 ms fade-in, 150 ms fade-out |

ambience.mp3 is a mix of the two recordings above. It is 32 s of both mixed, made into a 30 s seamless loop: the
last 2 s are crossfaded (equal power) into the start. Level is about -30 LUFS, MP3 at 64 kbps.
