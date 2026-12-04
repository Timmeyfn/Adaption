// Part of Adaption, a fork of Natro Macro. GPL-3.0. See LICENSE.md and FORK_NOTICE.md.
// Build helper used by build/build.ps1. Turns the bundled 32-bit interpreter into Adaption.exe:
//  - embeds the launcher script as RCDATA #1, which is where the AHK v2 interpreter looks for a compiled script
//  - embeds every macro file as one data blob (RCDATA "ADAPTION_DATA", unpacked by the launcher)
//  - replaces all icons with Adaption's and rewrites the version info
// Needs nothing but Windows and .NET (it calls the Win32 resource API directly).
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;

public static class AdaptionBuild {
    [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode)] static extern IntPtr LoadLibraryEx(string f, IntPtr h, uint flags);
    [DllImport("kernel32")] static extern bool FreeLibrary(IntPtr h);
    delegate bool EnumNameProc(IntPtr h, IntPtr type, IntPtr name, IntPtr l);
    delegate bool EnumLangProc(IntPtr h, IntPtr type, IntPtr name, ushort lang, IntPtr l);
    [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern bool EnumResourceNames(IntPtr h, IntPtr type, EnumNameProc p, IntPtr l);
    [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern bool EnumResourceLanguages(IntPtr h, IntPtr type, IntPtr name, EnumLangProc p, IntPtr l);
    [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode)] static extern IntPtr BeginUpdateResource(string f, bool del);
    [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode)] static extern bool UpdateResource(IntPtr u, IntPtr type, IntPtr name, ushort lang, byte[] data, uint size);
    [DllImport("kernel32", SetLastError = true)] static extern bool EndUpdateResource(IntPtr u, bool discard);

    const int RT_ICON = 3, RT_GROUP_ICON = 14, RT_VERSION = 16, RT_RCDATA = 10;
    const ushort LANG = 1033;

    static bool IsInt(IntPtr p) { return ((ulong)p.ToInt64() >> 16) == 0; }

    // Every (type, id, lang) of the given types. The stock interpreter uses numeric ids for these.
    static List<int[]> ListIds(string file, int[] types) {
        var o = new List<int[]>();
        IntPtr h = LoadLibraryEx(file, IntPtr.Zero, 0x2 /* LOAD_LIBRARY_AS_DATAFILE */);
        if (h == IntPtr.Zero) throw new Exception("Can't open " + file);
        try {
            foreach (int t in types) {
                int type = t;
                EnumResourceNames(h, (IntPtr)type, (hm, tt, n, l) => {
                    if (IsInt(n))
                        EnumResourceLanguages(hm, tt, n, (h3, t3, n3, lang, l3) => { o.Add(new[] { type, (int)n3, lang }); return true; }, IntPtr.Zero);
                    return true;
                }, IntPtr.Zero);
            }
        } finally { FreeLibrary(h); }
        return o;
    }

    // ---- payload: "ADPK", u32 format, 32-char build id, u32 count, then per file {u16 len, utf8 path, u32 size, bytes} ----
    public static string Pack(string root, string[] relPaths, string outFile) {
        var body = new MemoryStream();
        var w = new BinaryWriter(body);
        foreach (var rel in relPaths) {
            byte[] p = Encoding.UTF8.GetBytes(rel.Replace('/', '\\'));
            byte[] d = File.ReadAllBytes(Path.Combine(root, rel));
            w.Write((ushort)p.Length); w.Write(p); w.Write((uint)d.Length); w.Write(d);
        }
        w.Flush();
        string id;
        using (var sha = SHA256.Create())
            id = BitConverter.ToString(sha.ComputeHash(body.ToArray()), 0, 16).Replace("-", "").ToLowerInvariant();
        using (var f = new BinaryWriter(File.Create(outFile))) {
            f.Write(Encoding.ASCII.GetBytes("ADPK")); f.Write((uint)1); f.Write(Encoding.ASCII.GetBytes(id));
            f.Write((uint)relPaths.Length); f.Flush(); body.WriteTo(f.BaseStream);
        }
        return id;
    }

    // ---- icons: .ico file -> RT_ICON entries + an RT_GROUP_ICON directory ----
    static void AddIcons(IntPtr u, string ico, int[] groupIds) {
        byte[] f = File.ReadAllBytes(ico);
        int count = BitConverter.ToUInt16(f, 4);
        var grp = new MemoryStream(); var g = new BinaryWriter(grp);
        g.Write((ushort)0); g.Write((ushort)1); g.Write((ushort)count);
        for (int i = 0; i < count; i++) {
            int e = 6 + 16 * i;
            int size = BitConverter.ToInt32(f, e + 8), off = BitConverter.ToInt32(f, e + 12);
            byte[] img = new byte[size]; Array.Copy(f, off, img, 0, size);
            Update(u, RT_ICON, i + 1, LANG, img);
            g.Write(f, e, 12);          // width, height, colors, reserved, planes, bit count, bytes in resource
            g.Write((ushort)(i + 1));   // icon id instead of the file offset
        }
        g.Flush();
        foreach (int id in groupIds) Update(u, RT_GROUP_ICON, id, LANG, grp.ToArray());
    }

    // ---- version info (VS_VERSIONINFO) ----
    static void Pad(BinaryWriter w) { while (w.BaseStream.Position % 4 != 0) w.Write((byte)0); }
    static byte[] Block(string key, byte[] value, bool text, int valueLen, params byte[][] children) {
        var ms = new MemoryStream(); var w = new BinaryWriter(ms);
        w.Write((ushort)0); w.Write((ushort)valueLen); w.Write((ushort)(text ? 1 : 0));
        w.Write(Encoding.Unicode.GetBytes(key + "\0")); Pad(w);
        if (value != null) { w.Write(value); Pad(w); }
        foreach (var c in children) { w.Write(c); Pad(w); }
        w.Flush(); byte[] b = ms.ToArray();
        BitConverter.GetBytes((ushort)b.Length).CopyTo(b, 0);
        return b;
    }
    static byte[] Str(string k, string v) { return Block(k, Encoding.Unicode.GetBytes(v + "\0"), true, v.Length + 1); }
    static byte[] Version(int[] v, Dictionary<string, string> strings) {
        var fixd = new MemoryStream(); var f = new BinaryWriter(fixd);
        uint ms = (uint)(v[0] << 16 | v[1]), ls = (uint)(v[2] << 16 | v[3]);
        f.Write(0xFEEF04BDu); f.Write(0x00010000u); f.Write(ms); f.Write(ls); f.Write(ms); f.Write(ls);
        f.Write(0x3Fu); f.Write(0u); f.Write(0x40004u /* VOS_NT_WINDOWS32 */); f.Write(1u /* VFT_APP */); f.Write(0u); f.Write(0u); f.Write(0u);
        f.Flush();
        var kids = new List<byte[]>();
        foreach (var kv in strings) kids.Add(Str(kv.Key, kv.Value));
        byte[] table = Block("040904B0", null, true, 0, kids.ToArray());
        byte[] sfi = Block("StringFileInfo", null, true, 0, table);
        byte[] vfi = Block("VarFileInfo", null, true, 0, Block("Translation", new byte[] { 0x09, 0x04, 0xB0, 0x04 }, false, 4));
        return Block("VS_VERSION_INFO", fixd.ToArray(), false, 52, sfi, vfi);
    }

    static void Update(IntPtr u, int type, int id, ushort lang, byte[] d) {
        if (!UpdateResource(u, (IntPtr)type, (IntPtr)id, lang, d, d == null ? 0 : (uint)d.Length))
            throw new Exception("UpdateResource " + type + "/" + id + " failed " + Marshal.GetLastWin32Error());
    }
    static void UpdateNamed(IntPtr u, int type, string name, byte[] d) {
        IntPtr n = Marshal.StringToHGlobalUni(name);
        try {
            if (!UpdateResource(u, (IntPtr)type, n, LANG, d, (uint)d.Length))
                throw new Exception("UpdateResource " + name + " failed " + Marshal.GetLastWin32Error());
        } finally { Marshal.FreeHGlobal(n); }
    }

    public static void Make(string exe, string launcherScript, string payloadFile, string ico, string version,
                            string name, string description, string copyright) {
        var old = ListIds(exe, new[] { RT_ICON, RT_GROUP_ICON, RT_VERSION });
        var groups = new List<int>();
        foreach (var r in old) if (r[0] == RT_GROUP_ICON) groups.Add(r[1]);
        int[] v = Array.ConvertAll((version + ".0.0.0").Split('.'), int.Parse);
        IntPtr u = BeginUpdateResource(exe, false);
        if (u == IntPtr.Zero) throw new Exception("BeginUpdateResource failed " + Marshal.GetLastWin32Error());
        try {
            foreach (var r in old) Update(u, r[0], r[1], (ushort)r[2], null);   // drop the stock icons and version info
            AddIcons(u, ico, groups.ToArray());                                 // same group ids, so tray pause/suspend icons are ours too
            string ver = v[0] + "." + v[1] + "." + v[2] + "." + v[3];
            Update(u, RT_VERSION, 1, LANG, Version(v, new Dictionary<string, string> {
                { "CompanyName", name }, { "FileDescription", description }, { "FileVersion", ver },
                { "InternalName", name }, { "LegalCopyright", copyright }, { "OriginalFilename", name + ".exe" },
                { "ProductName", name }, { "ProductVersion", ver } }));
            Update(u, RT_RCDATA, 1, LANG, File.ReadAllBytes(launcherScript));   // RCDATA #1 = embedded script (AHK v2)
            UpdateNamed(u, RT_RCDATA, "ADAPTION_DATA", File.ReadAllBytes(payloadFile));
        } catch { EndUpdateResource(u, true); throw; }
        if (!EndUpdateResource(u, false)) throw new Exception("EndUpdateResource failed " + Marshal.GetLastWin32Error());
    }
}
