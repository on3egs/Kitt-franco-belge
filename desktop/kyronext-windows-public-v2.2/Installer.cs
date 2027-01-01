
using System; using System.Diagnostics; using System.IO; using System.IO.Compression; using System.Reflection; using System.Windows.Forms;
public static class Installer {
 [STAThread] public static int Main(string[] args) {
 bool test=args.Length==2&&args[0]=="--extract-test";
 string dst=test?Path.GetFullPath(args[1]):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"KYRONEXT-Public-V2.2");
 if(!test && MessageBox.Show("Installer KYRONEXT By Manix dans "+dst+" ? Usage personnel gratuit. Code consultable, droits reserves; modification, redistribution et revente du code propre soumises a autorisation ecrite. Les licences tierces restent applicables. Aucun lancement automatique.","KYRONEXT",MessageBoxButtons.OKCancel)!=DialogResult.OK)return 2;
 try {
 if(Directory.Exists(dst)) throw new IOException("Le dossier existe deja. Fermez ou sauvegardez une installation precedente.");
 Directory.CreateDirectory(dst); string prefix=dst.TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar;
 using(Stream s=Assembly.GetExecutingAssembly().GetManifestResourceStream("Payload"))
 using(ZipArchive z=new ZipArchive(s,ZipArchiveMode.Read)) foreach(var e in z.Entries){
 string p=Path.GetFullPath(Path.Combine(dst,e.FullName));
 if(!p.StartsWith(prefix,StringComparison.OrdinalIgnoreCase))throw new IOException("Archive invalide.");
 Directory.CreateDirectory(Path.GetDirectoryName(p)); using(Stream i=e.Open())using(FileStream o=new FileStream(p,FileMode.CreateNew)) i.CopyTo(o);
 }
 if(!test){
 string report="Le diagnostic materiel sera disponible dans KYRONEXT.";
 try {
 var info=new ProcessStartInfo(Path.Combine(dst,"runtime","python.exe"),"\""+Path.Combine(dst,"app","hardware_probe.py")+"\" --summary");
 info.UseShellExecute=false; info.CreateNoWindow=true; info.RedirectStandardOutput=true;
 var child=Process.Start(info);
 var reading=child.StandardOutput.ReadToEndAsync();
 if(child.WaitForExit(30000)) report=reading.Result;
 } catch(Exception) {}
 if(MessageBox.Show("Installation terminee.\n\n"+report+"\n\nOuvrir KYRONEXT pour choisir les modules ? Aucun micro ni telechargement automatique.","KYRONEXT",MessageBoxButtons.YesNo)==DialogResult.Yes) Process.Start(Path.Combine(dst,"KYRONEXT.exe"));
 }
 return 0;
 }catch(Exception e){if(test)Console.Error.WriteLine(e.Message);else MessageBox.Show(e.Message,"KYRONEXT");return 1;}
 }
}
