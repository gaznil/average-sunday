# Usage, from the repo root: python tools/audio/listen.py   (needs ffmpeg and numpy)
# Nobody can hear the cuts for you: length, loudness, peak, the middle of the spectrum and the strongest tone of each.
import glob,os,shutil,subprocess
import numpy as np
RATE=16000
winget=glob.glob(os.path.join(os.environ.get('LOCALAPPDATA',''),'Microsoft/WinGet/Packages/Gyan.FFmpeg*/*/bin/ffmpeg.exe'))
FF=shutil.which('ffmpeg') or winget[-1]
folder=next(f for f in ('public/assets/sound','../../public/assets/sound') if os.path.isdir(f))
for path in sorted(glob.glob(folder+'/*.mp3')):
    x=np.frombuffer(subprocess.run([FF,'-v','error','-i',path,'-ac','1','-ar',str(RATE),'-f','f32le','-'],capture_output=True).stdout,np.float32)
    s=np.abs(np.fft.rfft(x));f=np.fft.rfftfreq(len(x),1/RATE)
    print(f'{os.path.basename(path)[:-4]:14} {len(x)/RATE:5.2f} s  rms {20*np.log10(np.sqrt(np.mean(x*x))+1e-9):4.0f} dB  peak {20*np.log10(np.abs(x).max()+1e-9):4.0f} dB'
          f'  centre {np.sum(s*f)/np.sum(s):5.0f} Hz  strongest {f[np.argmax(s*(f>30))]:5.0f} Hz')
