import json
import sys
import time
from pathlib import Path
from urllib.request import Request, urlopen

source = Path(sys.argv[1])
output = Path(sys.argv[2])
voice = sys.argv[3] if len(sys.argv) > 3 else 'Thiện Minh'
output.mkdir(parents=True, exist_ok=True)
segments = json.loads(source.read_text(encoding='utf-8'))['segments']

for index, segment in enumerate(segments, 1):
    target = output / f"{int(segment['id']):04d}.wav"
    if target.exists() and target.stat().st_size > 1000:
        print(f"[{index}/{len(segments)}] skip {target.name}", flush=True)
        continue
    payload = json.dumps({
        'input': segment['vi'].strip(),
        'language': 'vi-VN',
        'voice': voice,
        'speed': 0.94,
        'format': 'wav',
    }, ensure_ascii=False).encode('utf-8')
    request = Request(
        'http://127.0.0.1:8010/v1/audio/speech',
        data=payload,
        headers={'Content-Type': 'application/json'},
        method='POST',
    )
    started = time.perf_counter()
    with urlopen(request, timeout=180) as response:
        data = response.read()
    target.write_bytes(data)
    print(f"[{index}/{len(segments)}] {target.name} {len(data)} bytes {time.perf_counter()-started:.1f}s", flush=True)

print(f"Generated {len(segments)} segment files in {output}")
