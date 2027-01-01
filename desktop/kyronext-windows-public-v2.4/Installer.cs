
using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Threading;
using System.Windows.Forms;
using System.Text;

public static class Installer {
    public const string AppVersion="2.4";
    public static string DefaultDestination() {
        return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"KYRONEXT-Public-V2.4");
    }
    public static string ReadEmbedded(string name) {
        using(Stream s=Assembly.GetExecutingAssembly().GetManifestResourceStream("Payload"))
        using(ZipArchive z=new ZipArchive(s,ZipArchiveMode.Read)) {
            var e=z.GetEntry(name); if(e==null) throw new IOException("Notice manquante.");
            using(StreamReader r=new StreamReader(e.Open(),Encoding.UTF8,true)) return r.ReadToEnd();
        }
    }
    public static long PayloadSize() {
        using(Stream s=Assembly.GetExecutingAssembly().GetManifestResourceStream("Payload"))
        using(ZipArchive z=new ZipArchive(s,ZipArchiveMode.Read)) {
            long length=0; foreach(var e in z.Entries) length+=e.Length; return length;
        }
    }
    public static string ValidateDestination(string destination) {
        if(String.IsNullOrWhiteSpace(destination)||!Path.IsPathRooted(destination)) throw new IOException("Choisis un dossier local valide.");
        string dst=Path.GetFullPath(destination);
        string root=Path.GetPathRoot(dst);
        if(String.Equals(dst.TrimEnd('\\'),root.TrimEnd('\\'),StringComparison.OrdinalIgnoreCase)||dst.StartsWith(@"\\")||dst.IndexOf(':',2)>=0)
            throw new IOException("Choisis un sous-dossier local, pas un disque ou un partage réseau entier.");
        if(Directory.Exists(dst)||File.Exists(dst)) throw new IOException("Ce dossier existe déjà. Choisis un emplacement neuf : aucun fichier existant ne sera écrasé.");
        string parent=Path.GetDirectoryName(dst);
        if(!Directory.Exists(parent)) throw new IOException("Le dossier parent doit exister.");
        var drive=new DriveInfo(root);
        if(drive.AvailableFreeSpace<PayloadSize()+50L*1024*1024)throw new IOException("Espace disque insuffisant (marge de 50 Mio incluse).");
        return dst;
    }
    public static void Extract(string target,Action<int,string> progress) {
        string dst=ValidateDestination(target);Directory.CreateDirectory(dst);
        string prefix=dst.TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar;
        using(Stream s=Assembly.GetExecutingAssembly().GetManifestResourceStream("Payload"))
        using(ZipArchive z=new ZipArchive(s,ZipArchiveMode.Read)) {
            long total=0,done=0;foreach(var e in z.Entries)total+=e.Length;
            var watch=Stopwatch.StartNew();byte[] buffer=new byte[128*1024];
            foreach(var e in z.Entries) {
                if(Path.IsPathRooted(e.FullName)||e.FullName.IndexOf(':')>=0)throw new IOException("Archive invalide.");
                string p=Path.GetFullPath(Path.Combine(dst,e.FullName));
                if(!p.StartsWith(prefix,StringComparison.OrdinalIgnoreCase))throw new IOException("Archive invalide.");
                if(String.IsNullOrEmpty(e.Name)){Directory.CreateDirectory(p);continue;}
                Directory.CreateDirectory(Path.GetDirectoryName(p));
                using(Stream input=e.Open())using(FileStream output=new FileStream(p,FileMode.CreateNew)){
                    int n;while((n=input.Read(buffer,0,buffer.Length))>0){output.Write(buffer,0,n);done+=n;
                        if(progress!=null&&watch.ElapsedMilliseconds>=80){progress(total<=0?0:(int)(100*done/total),e.Name);watch.Restart();}
                    }
                }
            }
        }
        if(!File.Exists(Path.Combine(dst,"KYRONEXT.exe")))throw new IOException("Lanceur absent après extraction.");
        if(progress!=null)progress(100,"Installation terminée.");
    }
    [STAThread] public static int Main(string[] args) {
        if(args.Length==2&&args[0]=="--extract-test"){
            try{Extract(args[1],null);return 0;}catch(Exception ex){Console.Error.WriteLine(ex.Message);return 1;}
        }
        Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
        try {
            using(var wizard=new SetupWizard()){
                if(args.Length==2&&args[0]=="--ui-test"){wizard.RenderTests(args[1]);return 0;}
                Application.Run(wizard);
            }
            return 0;
        }catch(Exception e){if(args.Length>0)Console.Error.WriteLine(e.Message);else MessageBox.Show(e.Message,"KYRONEXT");return 1;}
    }
}

public sealed class ScannerHeader:Panel {
    public ScannerHeader(){DoubleBuffered=true;BackColor=Color.FromArgb(12,14,20);}
    protected override void OnPaint(PaintEventArgs ev){
        base.OnPaint(ev);Graphics g=ev.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
        using(var fill=new LinearGradientBrush(ClientRectangle,Color.FromArgb(18,20,29),Color.FromArgb(47,11,22),0f))g.FillRectangle(fill,ClientRectangle);
        using(var pen=new Pen(Color.FromArgb(255,52,75),2))g.DrawLine(pen,0,Height-2,Width,Height-2);
        int sx=Width-260,sy=54;using(var dark=new SolidBrush(Color.FromArgb(35,12,22)))g.FillRectangle(dark,sx-12,sy-11,222,39);
        for(int i=0;i<8;i++){int level=75+(7-i)*23;using(var b=new SolidBrush(Color.FromArgb(Math.Min(level,255),35+i,50+i)))g.FillRectangle(b,sx+i*25,sy,19,15);}
        using(var white=new SolidBrush(Color.FromArgb(234,241,247)))using(var red=new SolidBrush(Color.FromArgb(255,62,81)))
        using(var big=new Font("Segoe UI",30,FontStyle.Bold))using(var small=new Font("Segoe UI",11,FontStyle.Bold)){
            g.DrawString("KYRONEXT",big,white,28,21);g.DrawString("BY MANIX  /  INSTALLATEUR WINDOWS",small,red,33,78);
        }
    }
}

public sealed class SetupWizard:Form {
    static readonly Color Bg=Color.FromArgb(14,18,26),Surface=Color.FromArgb(23,29,39),TextColor=Color.FromArgb(236,241,247),Muted=Color.FromArgb(165,178,195),Red=Color.FromArgb(220,43,65),Outline=Color.FromArgb(51,62,79);
    readonly string[] steps={"Bienvenue","Licence","Emplacement","Installation","Terminé"};
    readonly Panel body=new Panel(),side=new Panel(),footer=new Panel();
    readonly Button back, next, cancel;
    readonly Label[] stepLabels=new Label[5];
    int step=0;bool accepted=false,busy=false,completed=false;string destination=Installer.DefaultDestination();
    ProgressBar bar;Label progressText;TextBox destText;CheckBox acceptBox;
    public SetupWizard(){
        Text="KYRONEXT By Manix — Installation "+Installer.AppVersion;StartPosition=FormStartPosition.CenterScreen;
        ClientSize=new Size(966,642);FormBorderStyle=FormBorderStyle.FixedSingle;MaximizeBox=false;MinimizeBox=false;
        BackColor=Bg;ForeColor=TextColor;Font=new Font("Segoe UI",10f);AutoScaleMode=AutoScaleMode.Font;
        var grid=new TableLayoutPanel{Dock=DockStyle.Fill,ColumnCount=1,RowCount=3,BackColor=Bg,Margin=new Padding(0),Padding=new Padding(0)};
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute,119));grid.RowStyles.Add(new RowStyle(SizeType.Percent,100));grid.RowStyles.Add(new RowStyle(SizeType.Absolute,76));Controls.Add(grid);
        var header=new ScannerHeader{Dock=DockStyle.Fill,Margin=new Padding(0)};grid.Controls.Add(header,0,0);
        var center=new TableLayoutPanel{Dock=DockStyle.Fill,ColumnCount=2,RowCount=1,Margin=new Padding(0),Padding=new Padding(0),BackColor=Bg};
        center.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute,234));center.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,100));grid.Controls.Add(center,0,1);
        side.BackColor=Surface;side.Dock=DockStyle.Fill;side.Margin=new Padding(0);center.Controls.Add(side,0,0);
        body.BackColor=Bg;body.Dock=DockStyle.Fill;body.Margin=new Padding(0);center.Controls.Add(body,1,0);
        var sideTitle=LabelAt(side,"INSTALLATION / V"+Installer.AppVersion,16,24,202,30,10,Muted,true);
        for(int i=0;i<steps.Length;i++){stepLabels[i]=LabelAt(side,"",16,75+i*47,202,38,12,TextColor,true);stepLabels[i].TextAlign=ContentAlignment.MiddleLeft;}
        LabelAt(side,"100% facultatif\nAucun don obligatoire",20,329,190,66,10,Muted,false);
        footer.BackColor=Surface;footer.Dock=DockStyle.Fill;footer.Margin=new Padding(0);grid.Controls.Add(footer,0,2);
        LabelAt(footer,"KYRONEXT •  ÉDITION PUBLIQUE BÊTA",20,21,455,30,10,Muted,true);
        back=ButtonAt(footer,"Retour",548,18,115,40,false);next=ButtonAt(footer,"Continuer",673,18,145,40,true);cancel=ButtonAt(footer,"Annuler",828,18,116,40,false);
        back.Click+=(o,e)=>{if(!busy&&step>0&&step<3)Render(step-1,false);};
        next.Click+=(o,e)=>Advance();cancel.Click+=(o,e)=>{if(!busy)Close();};
        FormClosing+=(o,e)=>{if(busy)e.Cancel=true;};
        Render(0,false);
    }
    static Label LabelAt(Control parent,string text,int x,int y,int width,int height,float size,Color color,bool bold){
        var label=new Label{Text=text,ForeColor=color,BackColor=Color.Transparent,Font=new Font("Segoe UI",size,bold?FontStyle.Bold:FontStyle.Regular),AutoSize=false};
        label.SetBounds(x,y,width,height);parent.Controls.Add(label);return label;
    }
    static Button ButtonAt(Control parent,string text,int x,int y,int width,int height,bool primary){
        var b=new Button{Text=text,FlatStyle=FlatStyle.Flat,BackColor=primary?Red:Surface,ForeColor=TextColor,Font=new Font("Segoe UI",10f,FontStyle.Bold),Cursor=Cursors.Hand};
        b.FlatAppearance.BorderColor=primary?Red:Outline;b.FlatAppearance.BorderSize=1;b.FlatAppearance.MouseOverBackColor=primary?Color.FromArgb(177,38,53):Color.FromArgb(42,52,65);
        b.SetBounds(x,y,width,height);parent.Controls.Add(b);return b;
    }
    void Title(string text,string subtitle){
        LabelAt(body,text,28,24,666,46,22,TextColor,true);LabelAt(body,subtitle,30,79,655,60,11,Muted,false);
    }
    void Card(string head,string message,int y){
        var p=new Panel{BackColor=Surface};p.SetBounds(30,y,665,80);body.Controls.Add(p);
        var accent=new Panel{BackColor=Red};accent.SetBounds(0,0,4,80);p.Controls.Add(accent);
        LabelAt(p,head,17,10,625,23,11,TextColor,true);LabelAt(p,message,17,35,625,39,10,Muted,false);
    }
    void Render(int number,bool testing){
        step=number;while(body.Controls.Count>0)body.Controls[0].Dispose();
        for(int i=0;i<steps.Length;i++){stepLabels[i].Text=(i<step?"✓":(i+1).ToString("00"))+"   "+steps[i];stepLabels[i].BackColor=i==step?Color.FromArgb(58,18,31):Surface;stepLabels[i].ForeColor=i==step?Color.FromArgb(255,91,105):i<step?TextColor:Muted;}
        back.Enabled=step>0&&step<3;next.Enabled=true;cancel.Enabled=step!=3;next.Visible=step!=3;back.Visible=step<3;cancel.Text="Annuler";
        if(step==0){
            Title("Bienvenue, pilote.","Installe KYRONEXT By Manix sur ton PC. L'assistant vocal local sera configuré simplement après l'installation.");
            Card("01 /  Une installation légère","Moteur Python embarqué et interface Windows. Aucun téléchargement de modèle ou activation micro pendant ce setup.",143);
            Card("02 /  Ton matériel, tes choix","L'application détectera CPU, GPU, mémoire et espace disque; Auto, CPU ou GPU selon compatibilité réelle.",232);
            Card("03 /  Gratuit, à ton rythme","Les modèles et la voix IA sont optionnels. Les dons restent entièrement facultatifs.",321);
            next.Text="Continuer";
        }else if(step==1){
            Title("Licence et respect des droits","Lis les conditions d'utilisation du logiciel propre à KYRONEXT. Les licences des composants tiers restent applicables.");
            var box=new TextBox{Multiline=true,ReadOnly=true,ScrollBars=ScrollBars.Vertical,BackColor=Surface,ForeColor=TextColor,Font=new Font("Segoe UI",10f),BorderStyle=BorderStyle.FixedSingle,Text=Installer.ReadEmbedded("LICENCE-KYRONEXT.txt")};
            box.SetBounds(30,143,665,227);body.Controls.Add(box);
            acceptBox=new CheckBox{Text="J'ai lu ces conditions et je souhaite poursuivre l'installation.",ForeColor=TextColor,BackColor=Bg,Checked=accepted};
            acceptBox.SetBounds(30,381,665,32);body.Controls.Add(acceptBox);acceptBox.CheckedChanged+=(o,e)=>{accepted=acceptBox.Checked;next.Enabled=accepted;};
            next.Text="Accepter / Suivant";next.Enabled=accepted;
        }else if(step==2){
            Title("Où installer KYRONEXT ?","Le dossier utilisateur recommandé ne nécessite pas de droits administrateur. Choisis un dossier neuf.");
            LabelAt(body,"EMPLACEMENT LOCAL",30,147,660,28,11,Muted,true);
            destText=new TextBox{ReadOnly=true,BackColor=Surface,ForeColor=TextColor,Font=new Font("Segoe UI",11f),BorderStyle=BorderStyle.FixedSingle,Text=destination};
            destText.SetBounds(30,180,505,31);body.Controls.Add(destText);
            var choose=ButtonAt(body,"Parcourir…",547,176,147,38,false);choose.Click+=(o,e)=>{using(var dialog=new FolderBrowserDialog{Description="Choisis le dossier parent pour KYRONEXT",ShowNewFolderButton=false}){
                 if(dialog.ShowDialog(this)==DialogResult.OK){destination=Path.Combine(dialog.SelectedPath,"KYRONEXT-Public-V2.4");destText.Text=destination;}
            }};
            Card("Protection des fichiers","Le programme refuse un emplacement existant. Il n'écrase aucun fichier et ne lance pas un autre installateur.",237);
            Card("Espace nécessaire",String.Format("{0:F0} Mio à extraire + marge de sécurité. Les modèles et voix optionnels sont téléchargés séparément.",Installer.PayloadSize()/1048576.0),326);
            next.Text="Installer";
        }else if(step==3){
            Title("Installation en cours","Les fichiers locaux sont extraits dans le dossier sélectionné. Ne ferme pas cette fenêtre pendant la préparation.");
            LabelAt(body,"PROGRESSION",30,165,665,30,11,Muted,true);
            bar=new ProgressBar{Minimum=0,Maximum=100,Value=testing?67:0,Style=ProgressBarStyle.Continuous};bar.SetBounds(30,200,665,28);body.Controls.Add(bar);
            progressText=LabelAt(body,testing?"67%  |  Préparation du moteur local":"0%  |  Préparation…",30,246,665,48,13,TextColor,true);
            Card("Connexion non requise","Cette étape extrait les fichiers livrés dans le paquet. Les modules optionnels sont proposés plus tard, uniquement avec ton accord.",315);
        }else{
            Title(completed||testing?"Installation réussie":"Installation interrompue",completed||testing?"KYRONEXT est maintenant disponible. Tu décides quand l'ouvrir.":"Les fichiers déjà extraits restent dans le dossier partiel; aucune installation globale n'a été effectuée.");
            Card("Assistant local Windows","Le microphone reste coupé par défaut. L'application proposera le matériel et les modules optionnels au premier lancement.",143);
            var open=ButtonAt(body,"Ouvrir KYRONEXT",30,245,245,47,true);open.Enabled=completed||testing;open.Click+=(o,e)=>{if(completed){try{Process.Start(new ProcessStartInfo(Path.Combine(destination,"KYRONEXT.exe")){UseShellExecute=true});Close();}catch(Exception ex){MessageBox.Show(this,ex.Message,"KYRONEXT");}}};
            var dir=ButtonAt(body,"Ouvrir le dossier",288,245,190,47,false);dir.Enabled=completed||testing;dir.Click+=(o,e)=>{if(completed)Process.Start(new ProcessStartInfo(destination){UseShellExecute=true});};
            var donation=ButtonAt(body,"Soutenir Manix (facultatif)",30,315,270,43,false);donation.Click+=(o,e)=>OpenLink("https://kitt-franco-belge.be/");
            var socials=ButtonAt(body,"KITT Franco-Belge / réseaux",312,315,300,43,false);socials.Click+=(o,e)=>OpenLink("https://kitt-franco-belge.be/liens/");
            LabelAt(body,"Aucun don n'est nécessaire pour installer ou utiliser cette édition.",32,371,655,36,10,Muted,false);
            next.Text="Terminer";cancel.Visible=false;next.Visible=true;next.Enabled=true;
        }
        body.PerformLayout();
    }
    void OpenLink(string url){
        if(MessageBox.Show(this,"Ouvrir cette page officielle dans ton navigateur ?\n"+url,"Lien externe",MessageBoxButtons.YesNo,MessageBoxIcon.Question)==DialogResult.Yes)
            Process.Start(new ProcessStartInfo(url){UseShellExecute=true});
    }
    void Advance(){
        if(busy)return;
        if(step==0){Render(1,false);return;}
        if(step==1){if(accepted)Render(2,false);return;}
        if(step==2){
            try{destination=Installer.ValidateDestination(destination);}catch(Exception ex){MessageBox.Show(this,ex.Message,"Emplacement",MessageBoxButtons.OK,MessageBoxIcon.Warning);return;}
            Render(3,false);busy=true;cancel.Enabled=false;
            ThreadPool.QueueUserWorkItem(_=>{
                try{
                    Installer.Extract(destination,(value,name)=>BeginInvoke(new Action(()=>{bar.Value=Math.Min(100,Math.Max(0,value));progressText.Text=value+"%  |  "+name;})));
                    BeginInvoke(new Action(()=>{busy=false;completed=true;Render(4,false);}));
                }catch(Exception ex){BeginInvoke(new Action(()=>{busy=false;completed=false;Render(4,false);MessageBox.Show(this,ex.Message,"Installation interrompue",MessageBoxButtons.OK,MessageBoxIcon.Error);}));}
            });return;
        }
        if(step==4)Close();
    }
    public void RenderTests(string destination){
        Directory.CreateDirectory(destination);
        StartPosition=FormStartPosition.Manual;Location=new Point(-30000,-30000);ShowInTaskbar=false;
        Show();Application.DoEvents();CreateControl();PerformLayout();
        string[] names={"welcome","license","destination","progress","completion"};
        for(var i=0;i<5;i++){
            Render(i,true);PerformLayout();Application.DoEvents();Refresh();
            if(body.Controls.Count<3)throw new Exception("Écran vide.");
            foreach(Control c in body.Controls){if(c.Right>body.ClientSize.Width||c.Bottom>body.ClientSize.Height)throw new Exception("Élément hors panneau "+i+" "+c.Text);}
            using(var image=new Bitmap(Width,Height)){DrawToBitmap(image,new Rectangle(0,0,Width,Height));image.Save(Path.Combine(destination,names[i]+".png"),System.Drawing.Imaging.ImageFormat.Png);}
        }
        Hide();
    }
}
