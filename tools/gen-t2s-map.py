#!/usr/bin/env python3
# tools/gen-t2s-map.py —— 生成 src/util/t2s-map.js（开发期一次性工具）
#
# 为什么用 Python + libicucore：仓库是零依赖 Node，运行期不能引 ICU；
# 但机器上又找不到 opencc/zhconv。macOS 自带 ICU（/usr/lib/libicucore.A.dylib），
# 用 ctypes 调它的 Traditional-Simplified 转换器，把 data/rules 里出现过的繁体字
# 一次转换成简体，落成静态映射表提交进仓库。CI 不跑本脚本，运行期也不依赖 ICU。
#
# 用法：python3 tools/gen-t2s-map.py
# 输出：src/util/t2s-map.js（覆盖语料里出现过的全部汉字）
#
# 局限：上下文相关映射（如 乾→干）按语料里的多数用法取，只保证比对够用，不保证排版正确。
import ctypes
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
RULES = ROOT / 'data' / 'rules' / '09-朱鹊桥-解释判据.json'
OUT = ROOT / 'src' / 'util' / 't2s-map.js'

lib = ctypes.CDLL('/usr/lib/libicucore.A.dylib')
lib.utrans_openU.argtypes = [ctypes.c_void_p, ctypes.c_int32, ctypes.c_int, ctypes.c_void_p,
                             ctypes.c_int32, ctypes.c_void_p, ctypes.POINTER(ctypes.c_int32)]
lib.utrans_openU.restype = ctypes.c_void_p
lib.utrans_transUChars.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.POINTER(ctypes.c_int32),
                                   ctypes.c_int32, ctypes.c_int32, ctypes.POINTER(ctypes.c_int32),
                                   ctypes.POINTER(ctypes.c_int32)]
lib.utrans_transUChars.restype = None
lib.utrans_close.argtypes = [ctypes.c_void_p]
lib.u_strFromUTF8.argtypes = [ctypes.c_void_p, ctypes.c_int32, ctypes.POINTER(ctypes.c_int32),
                              ctypes.c_char_p, ctypes.c_int32, ctypes.POINTER(ctypes.c_int32)]
lib.u_strToUTF8.argtypes = [ctypes.c_char_p, ctypes.c_int32, ctypes.POINTER(ctypes.c_int32),
                            ctypes.c_void_p, ctypes.c_int32, ctypes.POINTER(ctypes.c_int32)]
lib.u_errorName.argtypes = [ctypes.c_int32]
lib.u_errorName.restype = ctypes.c_char_p

ST = ctypes.c_int32(0)
NAME = 'Traditional-Simplified'
_BUF = ctypes.create_string_buffer(NAME.encode('utf-16-le'), len(NAME) * 2)
TRANS = lib.utrans_openU(_BUF, len(NAME), 0, None, 0, None, ctypes.byref(ST))
if not TRANS:
    sys.exit('ICU 打不开 Traditional-Simplified: ' + lib.u_errorName(ST.value).decode())


def conv(s):
    st = ctypes.c_int32(0)
    n = len(s) * 4 + 16
    src = ctypes.create_string_buffer(n)
    srclen = ctypes.c_int32(0)
    lib.u_strFromUTF8(src, n, ctypes.byref(srclen), s.encode('utf-8'), -1, ctypes.byref(st))
    if st.value > 0:
        raise RuntimeError('u_strFromUTF8 ' + lib.u_errorName(st.value).decode())
    cap = srclen.value * 4 + 64
    text = ctypes.create_string_buffer(cap)
    ctypes.memmove(text, src, srclen.value * 2)
    tlen = ctypes.c_int32(srclen.value)
    limit = ctypes.c_int32(srclen.value)
    lib.utrans_transUChars(TRANS, text, ctypes.byref(tlen), cap // 2, 0, ctypes.byref(limit), ctypes.byref(st))
    if st.value > 0:
        raise RuntimeError('utrans_transUChars ' + lib.u_errorName(st.value).decode())
    out = ctypes.create_string_buffer(cap * 2)
    outlen = ctypes.c_int32(0)
    lib.u_strToUTF8(out, cap * 2, ctypes.byref(outlen), text, tlen.value, ctypes.byref(st))
    if st.value > 0:
        raise RuntimeError('u_strToUTF8 ' + lib.u_errorName(st.value).decode())
    return out.raw[:outlen.value].decode('utf-8')


def main():
    data = json.loads(RULES.read_text(encoding='utf-8'))
    lines = []
    for rec in data.get('records', []):
        for k in ('title', 'quote'):
            if rec.get(k):
                lines.append(str(rec[k]))
        for x in rec.get('logic') or []:
            lines.append(str(x))

    # 逐行转换 → 按字符对投票。只收「转换前后等长、且本字与简体不同」的字对，
    # 这样上下文相关的多字词映射不会把「俱樂部→俱乐部」的 俱→具 这种用法带偏太多。
    votes = {}
    for line in lines:
        simple = conv(line)
        if len(simple) != len(line):
            continue
        for a, b in zip(line, simple):
            if a == b or not re.match(r'[\u3400-\u9fff]', a):
                continue
            votes.setdefault(a, {})
            votes[a][b] = votes[a].get(b, 0) + 1

    mapping = {}
    for a, v in votes.items():
        mapping[a] = max(v.items(), key=lambda kv: (kv[1], -ord(kv[0])))[0]
    items = sorted(mapping.items())

    body = ['// src/util/t2s-map.js —— 繁体字 → 简体字映射（比对用，不是排版用）',
            '//',
            '// 为什么需要它：判据原文（data/rules/09-*.json）是繁体，成品是简体；',
            '// 不做归一，「為人正派」和「为人正派」的 2-gram 一个都对不上，',
            '// 行级引用校验就会把真依据判成假依据。',
            '//',
            '// 来源：ICU 的 Traditional-Simplified 转换（本机 ICU 78），',
            '//       对语料里的判据逐行转换后按字符多数票生成，只覆盖本仓语料出现过的字。',
            '//       个别字（如 乾→干）是上下文相关映射，取语料里的多数用法；比对够用，做排版不行。',
            '// 生成脚本：tools/gen-t2s-map.py（开发期一次性工具，CI 不跑、运行期不依赖 ICU）。',
            '',
            'export const T2S = {']
    row = []
    for a, b in items:
        row.append(f"'{a}':'{b}'")
        if len(row) == 24:
            body.append('  ' + ', '.join(row) + ',')
            row = []
    if row:
        body.append('  ' + ', '.join(row) + ',')
    body += ['};', '', 'export default T2S;', '']
    OUT.write_text('\n'.join(body), encoding='utf-8')
    print(f'{OUT}  ← {len(items)} 个字（语料 {len(lines)} 行）')


if __name__ == '__main__':
    main()
