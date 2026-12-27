/* What libtpms uses and Windows has no such function for. Given to the compiler with -include. */
#ifndef ANY_WINDOWS_H
#define ANY_WINDOWS_H
#ifndef _GNU_SOURCE
#define _GNU_SOURCE /* asprintf */
#endif
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <io.h>

#define index(s, c) strchr(s, c)
#define dprintf any_dprintf
#define vdprintf any_vdprintf

static inline int vdprintf(int fd, const char *format, va_list args)
{
    char text[2048];
    int n = vsnprintf(text, sizeof(text), format, args);

    if (n >= (int)sizeof(text)) {
        n = sizeof(text) - 1;
    }
    return n > 0 ? _write(fd, text, n) : n;
}

static inline int dprintf(int fd, const char *format, ...)
{
    va_list args;
    int n;

    va_start(args, format);
    n = vdprintf(fd, format, args);
    va_end(args);
    return n;
}
#endif
