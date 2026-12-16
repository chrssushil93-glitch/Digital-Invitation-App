# Velvet Noel artwork

Every picture of the Velvet Noel template (`public/scenes/noel`) and its music
(`public/audio/christmas-carol.mp3`) is made by these scripts: nothing is a photo or a stock file.

- `tree.py` builds the dressed tree in 3D (branch tips, ornaments, poinsettias, gold picks, lights, a satin
  ribbon) and draws it back to front; `room.py` is the out-of-focus room and foreground; `cover.py` puts them
  together and lists the frontmost lights, which `lib/templates.ts` makes twinkle (`fx.glints`).
- `envelope.py` is the embossed envelope, its gold wax seal (lit from a height map) and the liner.
- `mantel.py` is the scene behind the date, details and reply; `thumbs.py` the round thumbnails.
- `music.py` synthesises "We Wish You a Merry Christmas" (traditional) as a music box with strings.

Run from this folder, with Python 3, numpy, scipy, opencv-python and cairocffi:

```sh
mkdir -p out
python3 cover.py && python3 thumbs.py && python3 export.py
python3 music.py && ffmpeg -y -i out/carol.wav -c:a libmp3lame -b:a 112k ../../public/audio/christmas-carol.mp3
```

Change a colour, a seed or a count in the scripts and run them again to get new pictures.
