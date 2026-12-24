# sheet.sh dir cols width -> dir/sheet.jpg
cd "$1" && n=$(ls f_*.jpg | wc -l) && r=$(( (n + $2 - 1) / $2 )) && ls f_*.jpg | sed "s/.*/file '&'/" > l.txt && ffmpeg -v error -y -f concat -i l.txt -vf "scale=$3:-1,tile=$2x$r:padding=4" -frames:v 1 -q:v 3 sheet.jpg
