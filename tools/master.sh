# bash tools/master.sh <workdir> : score.wav -> master.wav (for the film) + assets/score.mp3 (for the page)
set -e; node tools/score.mjs "$1/score.wav" | tail -1
ffmpeg -v error -y -i "$1/score.wav" -af "highpass=f=24,equalizer=f=1300:t=q:w=.9:g=2.5,treble=g=1.5:f=3500,alimiter=limit=.87:level=0:attack=4:release=120" -c:a pcm_s24le "$1/master.wav"
ffmpeg -v error -y -i "$1/master.wav" -c:a libmp3lame -b:a 128k assets/score.mp3
ffmpeg -hide_banner -nostats -i assets/score.mp3 -af ebur128=peak=true:framelog=quiet -f null - 2>&1 | grep -E " I:|LRA:|Peak:"
