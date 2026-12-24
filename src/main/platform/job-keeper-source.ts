/**
 * The C# the job keeper runs. It holds one Windows Job Object for each watched program. A job
 * holds the program and everything it starts, also after the program that started it has ended,
 * which a walk through parents and children (taskkill /T) would miss. Closing a job ends
 * everything in it, so nothing is left behind even when the app is killed.
 *
 * It reads "add <job> <pid>", "kill <job>" and "free <job>" and answers "<job> ok" or "<job> no".
 */
export const JOB_KEEPER_SOURCE = `
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Threading;

public static class TablematesJobs {
  [StructLayout(LayoutKind.Sequential)]
  struct Limits {
    public long ProcessTime, JobTime;
    public uint Flags;
    public UIntPtr MinSet, MaxSet;
    public uint ProcessLimit;
    public UIntPtr Affinity;
    public uint Priority, Scheduling;
    public ulong Reads, Writes, Others, ReadBytes, WriteBytes, OtherBytes;
    public UIntPtr ProcessMemory, JobMemory, PeakProcessMemory, PeakJobMemory;
  }

  [StructLayout(LayoutKind.Sequential)]
  struct Counts {
    public long UserTime, KernelTime, PeriodUserTime, PeriodKernelTime;
    public uint PageFaults, Processes, Active, Ended;
  }

  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  struct Entry {
    public uint Size, Usage, Pid;
    public IntPtr Heap;
    public uint Module, Threads, Parent;
    public int Priority;
    public uint Flags;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string Name;
  }

  [DllImport("kernel32.dll")] static extern IntPtr CreateToolhelp32Snapshot(uint flags, uint pid);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32FirstW(IntPtr snapshot, ref Entry entry);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32NextW(IntPtr snapshot, ref Entry entry);
  [DllImport("kernel32.dll")] static extern bool GetProcessTimes(IntPtr process, out long created, out long exited, out long kernel, out long user);
  [DllImport("kernel32.dll")] static extern IntPtr CreateJobObject(IntPtr security, string name);
  [DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr job, int kind, ref Limits limits, int size);
  [DllImport("kernel32.dll")] static extern bool QueryInformationJobObject(IntPtr job, int kind, out Counts counts, int size, IntPtr used);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
  [DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
  [DllImport("kernel32.dll")] static extern bool TerminateJobObject(IntPtr job, uint exitCode);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);

  const int BasicCounts = 1, ExtendedLimits = 9;
  const uint KillOnClose = 0x2000, SetQuotaTerminateAndQuery = 0x1101, AllProcesses = 0x2;
  static readonly Dictionary<string, IntPtr> jobs = new Dictionary<string, IntPtr>();

  public static void Run() {
    Console.WriteLine("ready");
    for (var line = Console.ReadLine(); line != null; line = Console.ReadLine()) {
      var words = line.Split(' ');
      var ok = words[0] == "add" ? Add(words[1], int.Parse(words[2])) : End(words[1], words[0] == "kill");
      Console.WriteLine(words[1] + (ok ? " ok" : " no"));
    }
  }

  static bool Add(string key, int pid) {
    var job = CreateJobObject(IntPtr.Zero, null);
    long created = 0;
    var ok = Limit(job, KillOnClose) && Assign(job, pid, 0, out created);
    if (ok) {
      AddStarted(job, pid, created);
      jobs[key] = job;
    } else CloseHandle(job);
    return ok;
  }

  // Fails for a process that started before 'after': it only reuses the number of a parent.
  static bool Assign(IntPtr job, int pid, long after, out long created) {
    long exited, kernel, user;
    var process = OpenProcess(SetQuotaTerminateAndQuery, false, pid);
    var ok = GetProcessTimes(process, out created, out exited, out kernel, out user)
      && created >= after && AssignProcessToJobObject(job, process);
    CloseHandle(process);
    return ok;
  }

  // What a program started before it was in the job is not in it by itself. A launcher, such as
  // Git's bash.exe, starts the real program at once. So its descendants are looked up and added.
  static void AddStarted(IntPtr job, int root, long rootCreated) {
    var family = new Dictionary<int, long>();
    family[root] = rootCreated;
    for (var grew = true; grew;) {
      grew = false;
      var snapshot = CreateToolhelp32Snapshot(AllProcesses, 0);
      var entry = new Entry();
      entry.Size = (uint)Marshal.SizeOf(typeof(Entry));
      for (var more = Process32FirstW(snapshot, ref entry); more; more = Process32NextW(snapshot, ref entry)) {
        int pid = (int)entry.Pid, parent = (int)entry.Parent;
        long created;
        if (!family.ContainsKey(parent) || family.ContainsKey(pid)) continue;
        if (!Assign(job, pid, family[parent], out created)) continue;
        family[pid] = created;
        grew = true;
      }
      CloseHandle(snapshot);
    }
  }

  static bool End(string key, bool kill) {
    IntPtr job;
    if (!jobs.TryGetValue(key, out job)) return false;
    var ok = kill ? KillAll(job) : Limit(job, 0);
    CloseHandle(job);
    jobs.Remove(key);
    return ok;
  }

  static bool Limit(IntPtr job, uint flags) {
    var limits = new Limits();
    limits.Flags = flags;
    return SetInformationJobObject(job, ExtendedLimits, ref limits, Marshal.SizeOf(typeof(Limits)));
  }

  // Ending is not instant, so this waits until the job is empty.
  static bool KillAll(IntPtr job) {
    if (!TerminateJobObject(job, 1)) return false;
    Counts counts;
    for (var tries = 0; tries < 500; tries++) {
      if (!QueryInformationJobObject(job, BasicCounts, out counts, Marshal.SizeOf(typeof(Counts)), IntPtr.Zero)) return false;
      if (counts.Active == 0) return true;
      Thread.Sleep(10);
    }
    return false;
  }
}
`;
