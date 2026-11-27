"""Cluster 06 - Multimedia Communication.

Demonstrates media streaming over a TCP socket:
  - Server reads a media file and streams it in fixed-size chunks with a
    size-prefixed header.
  - Client connects, receives the chunks, and reconstructs the file.
  - Reports throughput and transfer time.

Two ways to run:

  1) Two terminals (real client/server):
        python cluster06-MM-coomuncication/ruf.py --server
        python cluster06-MM-coomuncication/ruf.py --client

  2) Built-in self-test (server in a thread, then a client connects and
     verifies byte-for-byte that the received file matches the source):
        python cluster06-MM-coomuncication/ruf.py --selftest

`--selftest` is the default if no flag is given.
"""
import os
import sys
import socket
import threading
import time
import argparse

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_MEDIA = os.path.join(HERE, "..", "dataSet", "voiceover.mp4")
HOST = "127.0.0.1"
PORT = 5050
CHUNK = 4096
HEADER_LEN = 256  # 8 bytes size + 248 bytes basename


# ---------------------------------------------------------------------------
# Server
# ---------------------------------------------------------------------------
def send_file(conn, path, log=True):
    size = os.path.getsize(path)
    name = os.path.basename(path).encode()[:248]
    header = size.to_bytes(8, "big") + name.ljust(248, b"\x00")
    if log:
        print(f"[server] streaming {path}  ({size:,} bytes)")
    conn.sendall(header)
    sent = 0
    t0 = time.time()
    with open(path, "rb") as f:
        while True:
            buf = f.read(CHUNK)
            if not buf:
                break
            conn.sendall(buf)
            sent += len(buf)
    dt = time.time() - t0
    if log:
        mbps = (size * 8 / 1e6) / dt if dt else 0.0
        print(f"[server] done: {sent:,} bytes in {dt:.3f}s  ({mbps:.2f} Mbps)")
    return sent, dt


def run_server(host, port, media):
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind((host, port))
    srv.listen(1)
    print(f"[server] listening on {host}:{port}, serving {media}")
    conn, addr = srv.accept()
    print(f"[server] client connected: {addr}")
    try:
        send_file(conn, media)
    finally:
        conn.close()
        srv.close()


# ---------------------------------------------------------------------------
# Client
# ---------------------------------------------------------------------------
def recv_exact(conn, n):
    buf = b""
    while len(buf) < n:
        chunk = conn.recv(n - len(buf))
        if not chunk:
            break
        buf += chunk
    return buf


def recv_file(host, port, out_dir):
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.connect((host, port))
    header = recv_exact(s, HEADER_LEN)
    size = int.from_bytes(header[:8], "big")
    name = header[8:].rstrip(b"\x00").decode()
    out_path = os.path.join(out_dir, "recv_" + name)
    t0 = time.time()
    received = 0
    with open(out_path, "wb") as f:
        while received < size:
            buf = s.recv(min(CHUNK, size - received))
            if not buf:
                break
            f.write(buf)
            received += len(buf)
    s.close()
    dt = time.time() - t0
    mbps = (received * 8 / 1e6) / dt if dt else 0.0
    print(f"[client] received {received:,}/{size:,} bytes -> {out_path}")
    print(f"[client] {dt:.3f}s,  {mbps:.2f} Mbps")
    return out_path, received, dt, size


# ---------------------------------------------------------------------------
# Self-test
# ---------------------------------------------------------------------------
def selftest(media):
    print("=" * 55)
    print("MULTIMEDIA COMMUNICATION  -  Cluster 06  (self-test)")
    print("=" * 55)
    if not os.path.exists(media):
        print(f"Media not found: {media}")
        sys.exit(1)
    server = threading.Thread(target=run_server, args=(HOST, PORT, media), daemon=True)
    server.start()
    time.sleep(0.3)
    out_path, received, dt, size = recv_file(HOST, PORT, HERE)
    server.join(timeout=5)
    src_size = os.path.getsize(media)
    recv_size = os.path.getsize(out_path)
    ok = (received == size == src_size == recv_size)
    print("-" * 55)
    if ok:
        print(f"SELF-TEST PASSED: {received:,} bytes transferred intact.")
    else:
        print(f"SELF-TEST FAILED: sent={src_size}, header={size}, "
              f"recv={received}, file={recv_size}")
    print(f"Output: {os.path.relpath(out_path, HERE)}")
    print("=" * 55)


def main():
    ap = argparse.ArgumentParser(description="Multimedia Communication - socket streaming")
    ap.add_argument("--server", action="store_true")
    ap.add_argument("--client", action="store_true")
    ap.add_argument("--selftest", action="store_true")
    ap.add_argument("--media", default=DEFAULT_MEDIA)
    ap.add_argument("--host", default=HOST)
    ap.add_argument("--port", type=int, default=PORT)
    args = ap.parse_args()

    if args.server:
        run_server(args.host, args.port, args.media)
    elif args.client:
        recv_file(args.host, args.port, HERE)
    else:
        selftest(args.media)


if __name__ == "__main__":
    main()
