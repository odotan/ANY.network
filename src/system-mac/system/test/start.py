#!/usr/bin/env python3
"""Starts a built system in QEMU, types on its keyboard, takes pictures of its screen and reads what check.sh says.
   start.py DISK OUT [--arm] [--minutes 12]
Nothing is added to the system: the check comes in from outside, as systemd credentials and a small extra disk."""
import argparse, base64, json, os, socket, subprocess, sys, time
a = argparse.ArgumentParser(); a.add_argument('disk'); a.add_argument('out'); a.add_argument('--arm', action='store_true'); a.add_argument('--show', action='store_true'); a.add_argument('--minutes', type=float, default=12); a.add_argument('--settle', default='25'); a = a.parse_args()
here = os.path.dirname(os.path.abspath(__file__)); os.makedirs(a.out, exist_ok=True)
unit = f'''[Unit]
Description=ANY OS check
After=graphical.target
[Service]
Type=simple
Environment=SETTLE={a.settle}
ExecStart=/bin/bash -c 'mkdir -p /run/check; mount -o ro /dev/disk/by-label/ANYCHECK /run/check; exec bash /run/check/check.sh'
StandardOutput=journal
'''
cred = lambda name, text: ['-smbios', f'type=11,value=io.systemd.credential.binary:{name}=' + base64.b64encode(text.encode()).decode()]
fat = os.path.join(a.out, 'check.img')
subprocess.run(['truncate', '-s', '8M', fat], check=True); subprocess.run(['mkfs.vfat', '-n', 'ANYCHECK', fat], check=True, stdout=subprocess.DEVNULL)
subprocess.run(['mcopy', '-i', fat, os.path.join(here, 'check.sh'), '::check.sh'], check=True)
inside = os.path.join(a.out, 'inside.img'); subprocess.run(['truncate', '-s', '2G', inside], check=True); subprocess.run(['mkfs.vfat', '-n', 'MAC', inside], check=True, stdout=subprocess.DEVNULL)
digest = lambda: subprocess.run(['sha256sum', inside], check=True, capture_output=True, text=True).stdout.split()[0]
before = digest()
kvm = os.access('/dev/kvm', os.W_OK) and not a.arm
qmp, log = os.path.join(a.out, 'qmp'), os.path.join(a.out, 'serial.log')
cmd = (['qemu-system-aarch64', '-M', 'virt', '-cpu', 'max,pauth-impdef=on', '-bios', '/usr/share/qemu-efi-aarch64/QEMU_EFI.fd'] if a.arm else
       ['qemu-system-x86_64', '-M', 'q35', '-cpu', 'host' if kvm else 'max', '-drive', 'if=pflash,format=raw,readonly=on,file=/usr/share/OVMF/OVMF_CODE_4M.fd', '-drive', f'if=pflash,format=raw,snapshot=on,file=/usr/share/OVMF/OVMF_VARS_4M.fd'])
cmd += (['-accel', 'kvm'] if kvm else ['-accel', 'tcg,thread=multi']) + ['-smp', '4', '-m', '6G', '-device', 'qemu-xhci',
        # the disk is a USB stick, as it will be, beside a disk of the computer's own, whose every byte is compared afterwards
        '-drive', f'if=none,id=stick,snapshot=on,file={a.disk},format=raw', '-device', 'usb-storage,drive=stick,bootindex=1',
        '-drive', f'if=none,id=inside,file={inside},format=raw', '-device', 'nvme,serial=inside,drive=inside',
        '-drive', f'if=virtio,format=raw,file={fat}', '-device', 'virtio-gpu-pci,xres=1440,yres=900', '-device', 'usb-kbd', '-device', 'usb-tablet', '-nic', 'user,model=virtio-net-pci',
        '-display', 'none', '-serial', f'file:{log}', '-qmp', f'unix:{qmp},server,nowait'] + cred('systemd.extra-unit.any-check.service', unit) + cred('systemd.unit-dropin.graphical.target', '[Unit]\nWants=any-check.service\n')
print('KVM' if kvm else 'without KVM, slow', flush=True); vm = subprocess.Popen(cmd); time.sleep(2)
s = socket.socket(socket.AF_UNIX); s.connect(qmp); f = s.makefile('rw')
def ask(what, **args):
    f.write(json.dumps({'execute': what, 'arguments': args}) + '\n'); f.flush()
    while True:
        r = json.loads(f.readline())
        if 'return' in r or 'error' in r: return r
f.readline(); ask('qmp_capabilities')
def picture(name): ask('screendump', filename=os.path.abspath(os.path.join(a.out, name + '.png')), format='png'); print('picture', name, flush=True)
def press(keys):       # one key, or some held together: meta_l+spc
    ask('send-key', keys=[{'type': 'qcode', 'data': k} for k in keys.split('+')], **{'hold-time': 80}); time.sleep(.25)
def write(text):
    for c in text: press({' ': 'spc', '\n': 'ret'}.get(c, c))
start, at, lines = time.time(), 0, []
while vm.poll() is None and time.time() - start < a.minutes * 60:
    time.sleep(1)
    try: new = open(log, errors='replace').read()[at:]
    except FileNotFoundError: continue
    cut = new.rfind('\n') + 1; at += cut
    for l in new[:cut].splitlines():
        if 'ANY-CHECK ' in l:
            l = l.split('ANY-CHECK ', 1)[1].strip()
            if lines and lines[-1] == l: continue      # it is said on more than one console
            lines.append(l); print(f'{time.time() - start:5.0f}s {l}', flush=True)
            if l.startswith('picture '): picture(l.split()[1])
            if l.startswith('press '): press(l.split()[1])
            if l.startswith('write '): write(l[6:])
if vm.poll() is None: picture('last'); vm.kill()
if a.show:      # the pictures, small, in the log too: gh run view --log shows them to someone who can't fetch files
    from PIL import Image
    import io, glob
    for f_ in sorted(glob.glob(os.path.join(a.out, '*.png'))):
        b = io.BytesIO(); Image.open(f_).convert('RGB').save(b, 'JPEG', quality=62); t = base64.b64encode(b.getvalue()).decode()
        for n in range(0, len(t), 4000): print('PICTURE', os.path.basename(f_), n // 4000, t[n:n + 4000])
if 'end' not in lines: print('It never got to the end. The last of what it said:'); print('\n'.join(open(log, errors='replace').read().splitlines()[-60:]))
vm.wait(); same = digest() == before; print('The computer\'s own disk: ' + ('not one byte changed' if same else 'CHANGED')); os.remove(inside)
bad = [l for l in lines if l.startswith('NO ')] + ([] if same else ['disk'])
sys.exit(1 if bad or 'ok desktop' not in lines else 0)
