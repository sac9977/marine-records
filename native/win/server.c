/*
 * Marine Passport — Windows single-file launcher + static server.
 *
 * Double-click MarinePassport.exe: serves the bundled web\ folder from the
 * directory the exe lives in on the canonical origin http://localhost:8765
 * and opens the default browser. Same architecture as the browser launch
 * path on every OS, so localStorage/IndexedDB stay on ONE origin.
 *
 * Zero external dependencies: Win32 + Winsock only. Cross-compile from macOS
 * with mingw-w64 (see native/build_win.sh) or build on Windows with MSYS2.
 * Close the console window (or Ctrl+C) to stop the server.
 */
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shellapi.h>
#include <winsock2.h>
#include <ws2tcpip.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifdef _MSC_VER
#pragma comment(lib, "ws2_32.lib")
#endif

#ifndef PORT
#define PORT 8765
#endif

static const char *mime_for(const char *ext) {
    if (!strcmp(ext, "html") || !strcmp(ext, "htm")) return "text/html; charset=utf-8";
    if (!strcmp(ext, "js")   || !strcmp(ext, "mjs"))  return "text/javascript; charset=utf-8";
    if (!strcmp(ext, "css"))                           return "text/css; charset=utf-8";
    if (!strcmp(ext, "json"))                            return "application/json";
    if (!strcmp(ext, "gif"))                               return "image/gif";
    if (!strcmp(ext, "png"))                               return "image/png";
    if (!strcmp(ext, "svg"))                               return "image/svg+xml";
    if (!strcmp(ext, "ico"))                               return "image/x-icon";
    if (!strcmp(ext, "woff2"))                                 return "font/woff2";
    if (!strcmp(ext, "woff"))                                  return "font/woff";
    return "application/octet-stream";
}

/* exe's own directory, so web\ can sit next to it */
static void exe_dir(char *out, size_t cap) {
    char path[MAX_PATH];
    GetModuleFileNameA(NULL, path, MAX_PATH);
    strcpy(out, path);
    char *slash = strrchr(out, '\\');
    if (slash) *slash = 0; else strcpy(out, ".");
}

static long file_len(FILE *f) {
    long cur = ftell(f);
    fseek(f, 0, SEEK_END);
    long end = ftell(f);
    fseek(f, cur, SEEK_SET);
    return end;
}

static void serve(SOCKET cs, const char *webroot) {
    char req[2048];
    int n = recv(cs, req, sizeof(req) - 1, 0);
    if (n <= 0) { closesocket(cs); return; }
    req[n] = 0;

    /* parse "GET /path... HTTP/1.1" */
    char path[1024];
    if (sscanf(req, "%*s %1023s", path) != 1) { closesocket(cs); return; }
    char *q = strchr(path, '?'); if (q) *q = 0;          /* strip query */
    if (!strcmp(path, "/")) strcpy(path, "/index.html");

    /* build filesystem path, refusing traversal */
    char fs[MAX_PATH];
    _snprintf(fs, sizeof(fs) - 1, "%s%s", webroot, path);
    fs[sizeof(fs) - 1] = 0;
    if (strstr(fs, "..")) {
        const char *b = "HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
        send(cs, b, (int)strlen(b), 0);
        closesocket(cs);
        return;
    }

    FILE *f = fopen(fs, "rb");
    if (!f) {
        const char *b = "HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
        send(cs, b, (int)strlen(b), 0);
        closesocket(cs);
        return;
    }

    const char *ext = strrchr(fs, '.');
    ext = ext ? ext + 1 : "";
    char hdr[512];
    int hn = _snprintf(hdr, sizeof(hdr) - 1,
        "HTTP/1.1 200 OK\r\nContent-Type: %s\r\nContent-Length: %ld\r\n"
        "Cache-Control: no-store\r\nConnection: close\r\n\r\n",
        mime_for(ext), file_len(f));
    hdr[hn] = 0;
    send(cs, hdr, hn, 0);

    char buf[65536];
    size_t got;
    while ((got = fread(buf, 1, sizeof(buf), f)) > 0) send(cs, buf, (int)got, 0);
    fclose(f);
    closesocket(cs);
}

int main(void) {
    char webroot[MAX_PATH];
    exe_dir(webroot, sizeof(webroot));
    strcat(webroot, "\\web");

    WSADATA wsa;
    if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) {
        printf("Winsock startup failed (%d). Closing.\n", WSAGetLastError());
        return 1;
    }

    SOCKET ls = socket(AF_INET, SOCK_STREAM, 0);
    struct sockaddr_in addr;
    addr.sin_family = AF_INET;
    addr.sin_port = htons(PORT);
    addr.sin_addr.s_addr = inet_addr("127.0.0.1");
    if (bind(ls, (struct sockaddr *)&addr, sizeof(addr)) != 0) {
        /* another instance already owns the canonical origin — just reuse it */
        int e = WSAGetLastError();
        if (e == WSAEADDRINUSE) {
            printf("Marine Passport server already running on port %d.\n", PORT);
            ShellExecuteA(NULL, "open", "http://localhost:8765/index.html", NULL, NULL, SW_SHOWNORMAL);
            return 0;
        }
        printf("bind failed: %d\n", e);
        return 1;
    }
    if (listen(ls, 16) != 0) { printf("listen failed: %d\n", WSAGetLastError()); return 1; }

    printf("Marine Passport serving %s on http://localhost:%d\n", webroot, PORT);
    printf("Close this window (or Ctrl+C) to stop.\n");
    ShellExecuteA(NULL, "open", "http://localhost:8765/index.html", NULL, NULL, SW_SHOWNORMAL);

    for (;;) {
        SOCKET cs = accept(ls, NULL, NULL);
        if (cs == INVALID_SOCKET) break;
        serve(cs, webroot);
    }
    closesocket(ls);
    WSACleanup();
    return 0;
}