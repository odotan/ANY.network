#include <windows.h>
int WINAPI wWinMain(HINSTANCE,HINSTANCE,LPWSTR a,int){ if(a&&*a) return 0; MessageBoxW(0,L"This is a Windows program that was installed with a normal Windows installer.",L"Hello from Windows",MB_OK|MB_ICONINFORMATION); return 0;}
