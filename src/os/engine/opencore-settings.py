#!/usr/bin/env python3
"""Makes OpenCore's settings from its makers' own example, for macOS in our engine.

    opencore-settings.py Sample.plist config.plist MAC-MODEL

Only what differs from the example is written here. macOS keeps all of its own
protection: nothing in it is patched, and System Integrity Protection stays on.
Each system's own number and serial come from the engine (OEM), so one file serves all.
"""
import plistlib
import sys



c = plistlib.load(open(sys.argv[1], 'rb'))
c = {k: v for k, v in c.items() if not k.startswith('#')}

c['ACPI']['Add'] = [{'Comment': 'Embedded controller and USB power', 'Enabled': True, 'Path': 'any-ec.aml'}]
c['ACPI']['Delete'], c['ACPI']['Patch'] = [], []

c['Booter']['MmioWhitelist'], c['Booter']['Patch'] = [], []
c['Booter']['Quirks'].update(EnableSafeModeSlide=False, FixupAppleEfiImages=False, ProvideCustomSlide=False, ResizeAppleGpuBars=0, SetupVirtualMap=False)

c['DeviceProperties'] = {'Add': {}, 'Delete': {}}

for part in ('Add', 'Block', 'Force', 'Patch'):
    c['Kernel'][part] = []
c['Kernel']['Emulate']['DummyPowerManagement'] = True  # there is no power chip in the window
c['Kernel']['Quirks']['ProvideCurrentCpuInfo'] = True

c['Misc']['Entries'], c['Misc']['Tools'], c['Misc']['BlessOverride'] = [], [], []
c['Misc']['Boot'].update(HideAuxiliary=False, ShowPicker=False, Timeout=0, PollAppleHotKeys=True)
c['Misc']['Debug']['Target'] = 0
c['Misc']['Security'].update(AllowSetDefault=True, ScanPolicy=0, SecureBootModel='Disabled', Vault='Optional')

nvram = c['NVRAM']['Add']
nvram['7C436110-AB2A-4BBB-A880-FE41995C9F82'] = {'boot-args': '', 'csr-active-config': bytes(4), 'prev-lang:kbd': b'', 'run-efi-updater': 'No'}

c['PlatformInfo']['Automatic'] = True
c['PlatformInfo']['Generic'].update(
    SystemProductName=sys.argv[3], SpoofVendor=True, SystemSerialNumber='OEM', SystemUUID='OEM', MLB='OEM')

driver = {'Arguments': '', 'Comment': '', 'Enabled': True, 'HideVerbose': False, 'LoadEarly': False}
c['UEFI']['Drivers'] = [driver | {'Path': 'OpenHfsPlus.efi'}, driver | {'Path': 'OpenRuntime.efi'}]
c['UEFI']['APFS'].update(MinDate=-1, MinVersion=-1)
c['UEFI']['Output']['Resolution'] = '1920x1080'
c['UEFI']['ReservedMemory'], c['UEFI']['Unload'] = [], []

plistlib.dump(c, open(sys.argv[2], 'wb'), sort_keys=True)
