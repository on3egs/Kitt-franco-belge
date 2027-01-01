
using System;using System.IO;using System.Linq;using System.Collections.Generic;using System.Text.RegularExpressions;using System.Security.Cryptography;using System.Diagnostics;
public static class Maintenance {
 public const string Marker="KYRONEXT-INSTALL.txt", DataMarker="KYRONEXT-DATA-ONLY.txt", BackupMarker="KYRONEXT-BACKUP.txt";
 static readonly string[] Managed={"app","runtime","KYRONEXT.exe","LISEZ-MOI.txt","THIRD-PARTY-NOTICES.txt","LICENCE-KYRONEXT.txt","RIGHTS-RESERVATION.txt","rights-reservation.json",Marker,DataMarker};
 static readonly string[,] Fingerprints={{"532328cad6c73a920cf0207585a13ac89a3e86732331dcbafd38c4c6c54ae813","0dc0dc3a04c5a49c01074b14bde9dfc88fa491df23c33e774d94a2997a2f50ea"},
{"532328cad6c73a920cf0207585a13ac89a3e86732331dcbafd38c4c6c54ae813","c3f9225107a8180a4d947dd3ae9d558183370ad69166f49220ecb2d85fee0a66"},
{"532328cad6c73a920cf0207585a13ac89a3e86732331dcbafd38c4c6c54ae813","cf6c022e2c60d66d4fc7687c5e4612ac39131e2d70a697bf8a680c98adcf7480"},
{"532328cad6c73a920cf0207585a13ac89a3e86732331dcbafd38c4c6c54ae813","dcf38b0de0220e7ffdad2b5d7b476502ced2391a7c5d841f32b52f6519cfaf51"}};
 public static bool PublicName(string path){return Regex.IsMatch(Path.GetFileName(path.TrimEnd('\\')), @"^KYRONEXT-Public(?:-V2(?:\.[0-9]+)?)?$",RegexOptions.IgnoreCase);}
 static string Full(string path){return Path.GetFullPath(path).TrimEnd('\\');}
 static bool Exists(string path){return File.Exists(path)||Directory.Exists(path);}
 static string Hash(string path){using(var f=File.OpenRead(path))using(var h=SHA256.Create())return BitConverter.ToString(h.ComputeHash(f)).Replace("-","").ToLowerInvariant();}
 static void NoReparse(string path){try{if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new IOException("Point de réanalyse ou lien refusé : "+path);}catch(FileNotFoundException){}catch(DirectoryNotFoundException){}}
 public static void SafeAncestors(string path){
  string full=Full(path),drive=Path.GetPathRoot(full);
  if(full.StartsWith(@"\\")||String.Equals(full,drive.TrimEnd('\\'),StringComparison.OrdinalIgnoreCase)||full.IndexOf(':',2)>=0)throw new IOException("Dossier local précis requis.");
  string cursor=full;while(!String.IsNullOrEmpty(cursor)){NoReparse(cursor);string parent=Path.GetDirectoryName(cursor);if(String.IsNullOrEmpty(parent)||parent==cursor)break;cursor=parent;}
 }
 public static void SafeTree(string path){
  NoReparse(path);if(!Directory.Exists(path))return;
  foreach(string entry in Directory.EnumerateFileSystemEntries(path)){NoReparse(entry);if(Directory.Exists(entry))SafeTree(entry);}
 }
 public static void WriteMarker(string root){File.WriteAllText(Path.Combine(root,Marker),"KYRONEXT-PUBLIC-INSTALL\nversion=2.5\n");}
 public static string Inspect(string path){
  try{
   if(String.IsNullOrWhiteSpace(path))return null;
   path=Full(path);if(!Directory.Exists(path)||!PublicName(path))return null;SafeAncestors(path);
   string marker=Path.Combine(path,Marker),data=Path.Combine(path,DataMarker);
   if(File.Exists(data)){NoReparse(data);if(File.ReadAllText(data).StartsWith("KYRONEXT-PUBLIC-DATA-ONLY\n"))return "Données conservées (réinstallation)";}
   string license=Path.Combine(path,"LICENCE-KYRONEXT.txt");
   if(!File.Exists(license))return null;NoReparse(license);if(!File.ReadAllText(license).StartsWith("KYRONEXT By Manix"))return null;
   if(File.Exists(marker)){
    NoReparse(marker);string content=File.ReadAllText(marker);
    if(content.StartsWith("KYRONEXT-PUBLIC-INSTALL\nversion=2.5\n"))return "V2.5";
   }
   string exe=Path.Combine(path,"KYRONEXT.exe"),code=Path.Combine(path,"app","public_app.py"),python=Path.Combine(path,"runtime","python.exe");
   if(!File.Exists(exe)||!File.Exists(code)||!File.Exists(python))return null;
   foreach(string item in new[]{exe,code,python})SafeAncestors(item);
   string a=Hash(exe),b=Hash(code);
   for(int i=0;i<Fingerprints.GetLength(0);i++)if(a==Fingerprints[i,0]&&b==Fingerprints[i,1])return "Version publique antérieure";
   return null;
  }catch(IOException){return null;}catch(UnauthorizedAccessException){return null;}
 }
 public static string[] Discover(){
  string local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
  return new[]{"KYRONEXT-Public-V2.5","KYRONEXT-Public-V2.4","KYRONEXT-Public-V2.3","KYRONEXT-Public-V2.2","KYRONEXT-Public-V2.1","KYRONEXT-Public-V2","KYRONEXT-Public"}.Select(x=>Path.Combine(local,x)).Where(x=>Inspect(x)!=null).ToArray();
 }
 static void Move(string old,string newer){
  NoReparse(old);if(Exists(newer))throw new IOException("Destination déjà présente : "+newer);
  if(Directory.Exists(old))Directory.Move(old,newer);else File.Move(old,newer);
 }
 static void EnsureIdle(string root){
  string prefix=root+"\\";
  foreach(var proc in Process.GetProcesses()){
   try{string exe=proc.MainModule.FileName;if(exe.StartsWith(prefix,StringComparison.OrdinalIgnoreCase)&&
       (exe.EndsWith("\\KYRONEXT.exe",StringComparison.OrdinalIgnoreCase)||exe.EndsWith("\\runtime\\pythonw.exe",StringComparison.OrdinalIgnoreCase)||exe.EndsWith("\\runtime\\python.exe",StringComparison.OrdinalIgnoreCase)))throw new IOException("Ferme KYRONEXT avant de mettre à jour ou désinstaller.");}
   catch(System.ComponentModel.Win32Exception){}catch(InvalidOperationException){}finally{proc.Dispose();}
  }
 }
 static string Sibling(string root,string kind){return Path.Combine(Path.GetDirectoryName(root),Path.GetFileName(root)+"."+kind+"-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+"-"+Guid.NewGuid().ToString("N").Substring(0,8));}
 static FileStream Lock(string root,out string path){path=Path.Combine(Path.GetDirectoryName(root),"."+Path.GetFileName(root)+".maintenance.lock");SafeAncestors(path);return new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None);}
 static void MarkBackup(string backup){using(var f=new FileStream(Path.Combine(backup,BackupMarker),FileMode.CreateNew,FileAccess.Write))using(var w=new StreamWriter(f))w.Write("KYRONEXT-SETUP-BACKUP-V2.5\n");}
 public static string Upgrade(string dest,Action<int,string> progress,int failAfter=0){
  string root=Full(dest);if(Inspect(root)==null)throw new IOException("Installation publique non reconnue; aucun changement effectué.");
  SafeAncestors(root);EnsureIdle(root);
  foreach(string item in Managed){string p=Path.Combine(root,item);if(Exists(p))SafeTree(p);}
  string stage=Sibling(root,"stage"),backup=Sibling(root,"backup"),lockfile;
  var movedOld=new List<string>();var movedNew=new List<string>();int operations=0;
  using(var guard=Lock(root,out lockfile)){
   try{
    Installer.Extract(stage,(p,n)=>{if(progress!=null)progress(p*80/100,"Préparation : "+n);});
    SafeTree(stage);Directory.CreateDirectory(backup);MarkBackup(backup);
    foreach(string item in Managed){string p=Path.Combine(root,item);if(Exists(p)){Move(p,Path.Combine(backup,item));movedOld.Add(item);operations++;if(failAfter==operations)throw new IOException("Échec simulé de transaction.");}}
    foreach(string item in Managed){string p=Path.Combine(stage,item);if(Exists(p)){Move(p,Path.Combine(root,item));movedNew.Add(item);operations++;if(failAfter==operations)throw new IOException("Échec simulé de transaction.");}}
    if(!File.Exists(Path.Combine(root,"KYRONEXT.exe"))||Inspect(root)==null)throw new IOException("Installation non confirmée.");
    Directory.Delete(stage,false);if(progress!=null)progress(100,"Mise à jour vérifiée; sauvegarde conservée.");return backup;
   }catch(Exception e){
    bool restored=true;
    foreach(string item in Enumerable.Reverse(movedNew)){try{Move(Path.Combine(root,item),Path.Combine(stage,item));}catch{restored=false;}}
    foreach(string item in Enumerable.Reverse(movedOld)){try{Move(Path.Combine(backup,item),Path.Combine(root,item));}catch{restored=false;}}
    throw new IOException(e.Message+(restored?" Restauration effectuée.":" Restauration incomplète : ne relance pas le programme; sauvegarde : "+backup));
   }finally{guard.Dispose();try{File.Delete(lockfile);}catch{}}
  }
 }
 public static string Uninstall(string dest,bool keepData,Action<int,string> progress){
  string root=Full(dest);if(Inspect(root)==null)throw new IOException("Installation publique non reconnue; aucun changement effectué.");
  SafeAncestors(root);EnsureIdle(root);string backup=Sibling(root,"backup"),lockfile;
  var moved=new List<string>();bool entire=false;
  using(var guard=Lock(root,out lockfile)){
   try{
    if(!keepData){SafeTree(root);Directory.Move(root,backup);entire=true;MarkBackup(backup);}
    else{
      foreach(string item in Managed){string p=Path.Combine(root,item);if(Exists(p))SafeTree(p);}
      Directory.CreateDirectory(backup);MarkBackup(backup);
      foreach(string item in Managed){string p=Path.Combine(root,item);if(Exists(p)){Move(p,Path.Combine(backup,item));moved.Add(item);}}
      File.WriteAllText(Path.Combine(root,DataMarker),"KYRONEXT-PUBLIC-DATA-ONLY\n");
    }
    if(progress!=null)progress(100,"Désinstallation terminée; sauvegarde conservée.");return backup;
   }catch(Exception e){
    bool restored=true;
    if(entire){try{if(File.Exists(Path.Combine(backup,BackupMarker)))File.Delete(Path.Combine(backup,BackupMarker));Directory.Move(backup,root);}catch{restored=false;}}
    else{foreach(string item in Enumerable.Reverse(moved)){try{Move(Path.Combine(backup,item),Path.Combine(root,item));}catch{restored=false;}}}
    throw new IOException(e.Message+(restored?" Restauration effectuée.":" Restauration incomplète : "+backup));
   }finally{guard.Dispose();try{File.Delete(lockfile);}catch{}}
  }
 }
 public static void PurgeBackup(string backup,string dest){
  string original=Full(dest),path=Full(backup);
  if(!PublicName(original)||!String.Equals(Path.GetDirectoryName(original),Path.GetDirectoryName(path),StringComparison.OrdinalIgnoreCase)||!Path.GetFileName(path).StartsWith(Path.GetFileName(original)+".backup-",StringComparison.OrdinalIgnoreCase))throw new IOException("Sauvegarde non reconnue.");
  SafeAncestors(path);SafeTree(path);
  if(!File.Exists(Path.Combine(path,BackupMarker))||File.ReadAllText(Path.Combine(path,BackupMarker))!="KYRONEXT-SETUP-BACKUP-V2.5\n")throw new IOException("Marqueur de sauvegarde absent.");
  DeleteOwnedTree(path,path+"\\");
 }
 static void DeleteOwnedTree(string path,string prefix){
  string full=Full(path);
  if(!String.Equals(full+"\\",prefix,StringComparison.OrdinalIgnoreCase)&&!full.StartsWith(prefix,StringComparison.OrdinalIgnoreCase))throw new IOException("Suppression hors sauvegarde refusée.");
  NoReparse(full);
  foreach(string entry in Directory.EnumerateFileSystemEntries(full)){
   NoReparse(entry);string child=Full(entry);if(!child.StartsWith(prefix,StringComparison.OrdinalIgnoreCase))throw new IOException("Suppression hors sauvegarde refusée.");
   if(Directory.Exists(child))DeleteOwnedTree(child,prefix);else File.Delete(child);
  }
  Directory.Delete(full,false);
 }
 public static void RequireTestSandbox(string target){
  string root=Full(target),parent=Path.GetDirectoryName(root);
  if(!PublicName(root)||!Path.GetFileName(parent).StartsWith("KYRONEXT-Test-",StringComparison.OrdinalIgnoreCase)||!File.Exists(Path.Combine(parent,"SYNTHETIC-ONLY.txt"))||File.ReadAllText(Path.Combine(parent,"SYNTHETIC-ONLY.txt"))!="KYRONEXT SYNTHETIC TEST\n")throw new IOException("Mode test réservé à un dossier synthétique.");
  SafeAncestors(root);
 }
}
