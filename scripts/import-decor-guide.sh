#!/bin/sh
# Read NERTO's Decor & Options Guide (the PDF is kept outside the repo) into the designer:
#   lib/customizer/guide.generated.ts       Pine Grove and Pleasant Valley finishes and options, as the guide names and marks them
#   public/customizer/swatches/guide/       every picture, cropped from the guide's own page
#   lib/customizer/ai-homes.generated.ts    the homes whose picks are previewed with AI, and their photographs
# Needs python3 with pdfplumber, numpy and Pillow, and poppler's pdftoppm.
#   sh scripts/import-decor-guide.sh path/to/NERTO-Decor-and-Options-Guide.pdf
set -e
here=$(cd "$(dirname "$0")" && pwd)
repo=$(dirname "$here")
mkdir -p "$repo/.cache/decor-guide"
python3 -I "$here/decor-guide/read_guide.py" "$1" "$repo/.cache/decor-guide/groups.json"
python3 -I "$here/decor-guide/build_guide.py" "$1" "$repo/.cache/decor-guide/groups.json" "$repo"
python3 -I "$here/decor-guide/ai_homes.py" "$repo" g-3002,netr-g-3157,netr-g-3465,netr-g-624,g-16-624,netr-g-618,g-618,zk-1100,g-489,essentials-a27601
