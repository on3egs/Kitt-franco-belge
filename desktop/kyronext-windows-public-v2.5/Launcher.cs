
using System; using System.Diagnostics; using System.IO; using System.Windows.Forms;
public static class Launcher {
 [STAThread] public static int Main(string[] args) {
 string root=AppDomain.CurrentDomain.BaseDirectory; bool test=args.Length==1 && args[0]=="--selftest";
 try {
 var p=new ProcessStartInfo(Path.Combine(root,"runtime", test?"python.exe":"pythonw.exe"),"\""+Path.Combine(root,"app","public_app.py")+"\""+(test?" --selftest":""));
 p.WorkingDirectory=root; p.UseShellExecute=false; p.EnvironmentVariables.Remove("PYTHONHOME"); p.EnvironmentVariables.Remove("PYTHONPATH"); p.EnvironmentVariables["PYTHONNOUSERSITE"]="1";
 if(test){p.RedirectStandardOutput=true;p.RedirectStandardError=true;var proc=Process.Start(p); string output=proc.StandardOutput.ReadToEnd()+proc.StandardError.ReadToEnd();proc.WaitForExit();File.WriteAllText(Path.Combine(root,"selftest.log"),output);return proc.ExitCode;}
 Process.Start(p); return 0;
 } catch(Exception e){MessageBox.Show(e.Message,"KYRONEXT");return 1;}
 }
}
