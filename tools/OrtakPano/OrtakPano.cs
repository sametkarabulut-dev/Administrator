using System;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Security;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;

class OrtakPano : Form {
    const int Port = 8092, Limit = 262144;
    [DllImport("user32.dll")] static extern uint GetClipboardSequenceNumber();
    readonly TextBox peer = new TextBox();
    readonly Label state = new Label(), progress = new Label(), pin = new Label();
    readonly Button send = new Button(), receive = new Button(), stop = new Button();
    readonly Timer tick = new Timer { Interval = 200 };
    TcpListener server;
    TcpClient client;
    SslStream tls;
    BinaryWriter writer;
    string local;
    int sent;
    uint sequence;
    DateTime expires;
    bool active, sending, stopped;
    static readonly Encoding Utf8 = new UTF8Encoding(false,true);

    static string Wifi() {
        foreach(var n in NetworkInterface.GetAllNetworkInterfaces()) {
            if(n.NetworkInterfaceType!=NetworkInterfaceType.Wireless80211 || n.OperationalStatus!=OperationalStatus.Up) continue;
            foreach(var a in n.GetIPProperties().UnicastAddresses)
                if(a.Address.AddressFamily==AddressFamily.InterNetwork) return a.Address.ToString();
        }
        return "";
    }
    static string Code(X509Certificate cert) {
        using(var sha=SHA256.Create())
            return BitConverter.ToString(sha.ComputeHash(cert.GetRawCertData()),0,6);
    }
    static X509Certificate2 Certificate() {
        using(var key=RSA.Create()) {
            key.KeySize=2048;
            var req=new CertificateRequest("CN=OrtakPano",key,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1);
            using(var cert=req.CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-5),DateTimeOffset.UtcNow.AddHours(1)))
                return new X509Certificate2(cert.Export(X509ContentType.Pfx));
        }
    }
    static SslStream Connect(TcpClient socket,bool host,X509Certificate2 cert) {
        socket.NoDelay=true;
        socket.ReceiveTimeout=45000;
        socket.SendTimeout=5000;
        var stream=host ? new SslStream(socket.GetStream()) : new SslStream(socket.GetStream(),false,(s,c,chain,errors)=>c!=null);
        // No clipboard data until the two people compare the certificate fingerprint.
        if(host) stream.AuthenticateAsServer(cert,false,System.Security.Authentication.SslProtocols.Tls12,false);
        else stream.AuthenticateAsClient("OrtakPano",null,System.Security.Authentication.SslProtocols.Tls12,false);
        return stream;
    }
    static void Write(BinaryWriter w,string text) {
        byte[] bytes=Utf8.GetBytes(text);
        w.Write(bytes.Length);
        w.Write(bytes);
        w.Flush();
    }
    static string Read(BinaryReader r) {
        int n=r.ReadInt32();
        if(n<0 || n>Limit) throw new InvalidDataException();
        var bytes=r.ReadBytes(n);
        if(bytes.Length!=n) throw new EndOfStreamException();
        return Utf8.GetString(bytes);
    }
    void Add(Control c,string text,int x,int y,int width,int height) {
        c.Text=text;
        c.SetBounds(x,y,width,height);
        Controls.Add(c);
    }
    OrtakPano(string target, bool wait) {
        local=Wifi();
        Text="Ortak Pano  •  Samet ve Yunus";
        Font=new Font("Segoe UI",10);
        BackColor=Color.FromArgb(22,33,48);
        ForeColor=Color.White;
        ClientSize=new Size(460,424);
        FormBorderStyle=FormBorderStyle.FixedSingle;
        MaximizeBox=false;
        StartPosition=FormStartPosition.CenterScreen;
        var title=new Label { Font=new Font("Segoe UI",16,FontStyle.Bold) };
        Add(title,"Ortak Pano",22,16,415,38);
        Add(new Label(),"Bu bilgisayar  ·  "+local,24,60,412,24);
        Add(new Label(),"Diğer bilgisayarın Wi-Fi adresi",24,92,412,22);
        Add(peer,target,24,117,412,29);
        Add(send,"Metin gönder",24,157,200,40);
        Add(receive,"Metin al",236,157,200,40);
        Add(state,"Bir rol seçin. Mevcut pano paylaşılmaz.",24,211,412,46);
        Add(pin,"",24,257,412,30);
        pin.ForeColor=Color.LightSkyBlue;
        Add(progress,"30 dakika • Yeni metinler, şifreler dahil, aktarılabilir.\nÖzel bilgi kopyalamadan önce paylaşımı durdurun.",24,292,412,64);
        Add(stop,"Durdur ve kapat",24,364,412,39);
        foreach(Button b in new[]{send,receive,stop}) {
            b.FlatStyle=FlatStyle.Flat;
            b.BackColor=b==stop?Color.FromArgb(133,42,55):Color.FromArgb(25,80,125);
        }
        send.Click+=async (s,e)=>await Start(true);
        receive.Click+=async (s,e)=>await Start(false);
        stop.Click+=(s,e)=>Close();
        FormClosing+=(s,e)=>Finish("Oturum kapandı.");
        tick.Tick+=(s,e)=>Poll();
        if(wait) Shown+=async (s,e)=>await Start(true);
    }
    void Finish(string reason) {
        if(stopped) return;
        stopped=true;
        active=false;
        tick.Stop();
        if(server!=null) server.Stop();
        if(client!=null) client.Close();
        if(tls!=null) tls.Dispose();
        state.Text=reason;
        pin.Text="Paylaşım kapalı";
        progress.Text="Tekrar bağlanmak için uygulamayı yeniden açın.";
        Text="Ortak Pano • Durdu";
    }
    async Task Start(bool host) {
        IPAddress other;
        if(local=="" || !IPAddress.TryParse(peer.Text.Trim(),out other) ||
           other.AddressFamily!=AddressFamily.InterNetwork || other.ToString()==local ||
           !other.ToString().StartsWith(local.Substring(0,local.LastIndexOf('.')+1))) {
            state.Text="Aynı Wi-Fi ağındaki diğer bilgisayarın IPv4 adresini girin.";return;
        }
        send.Enabled=receive.Enabled=peer.Enabled=false;
        sending=host;
        expires=DateTime.UtcNow.AddMinutes(15);
        tick.Start();
        try {
            if(host) {
                state.Text="Alıcı bekleniyor  ·  "+other+"\nKarşı bilgisayarda Metin al seçilsin.";
                server=new TcpListener(IPAddress.Parse(local),Port);
                server.Start();
                while(true) {
                    var candidate=await server.AcceptTcpClientAsync();
                    if(((IPEndPoint)candidate.Client.RemoteEndPoint).Address.Equals(other)) {client=candidate; break;}
                    candidate.Close();
                }
                server.Stop();
                using(var cert=Certificate()) {
                    pin.Text="Kod   "+Code(cert);
                    tls=await Task.Run(()=>Connect(client,true,cert));
                }
            } else {
                state.Text="Göndericiye bağlanılıyor…";
                client=new TcpClient(new IPEndPoint(IPAddress.Parse(local),0));
                await client.ConnectAsync(other,Port);
                tls=await Task.Run(()=>Connect(client,false,null));
                pin.Text="Kod   "+Code(tls.RemoteCertificate);
            }
            if(stopped) return;
            state.Text="Kodları karşılaştırın  ·  "+other;
            string warning=host?"Yeni kopyaladığın tüm metinler diğer bilgisayara gönderilecek.":"Gelen metinler bu bilgisayarın panosunun üzerine yazılacak.";
            if(MessageBox.Show(this,pin.Text+"\n\n"+warning+"\n\nKodlar aynı mı? 30 dakikalık aktarımı başlatmak istiyor musun?",
                   "Ortak Pano • "+other,MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes) {
                Finish("Eşleştirme iptal edildi.");return;
            }
            state.Text="Diğer bilgisayarın onayı bekleniyor…";
            var reader=new BinaryReader(tls,Utf8,true);
            writer=new BinaryWriter(tls,Utf8,true);
            await Task.Run(()=>{writer.Write((byte)1);writer.Flush();if(reader.ReadByte()!=1)throw new InvalidDataException();});
            if(stopped) return;
            sequence=GetClipboardSequenceNumber();
            expires=DateTime.UtcNow.AddMinutes(30);
            active=true;
            state.Text=host?"CANLI • Yeni metinler gönderiliyor":"CANLI • Gelen metni Ctrl+V ile yapıştır";
            Text=state.Text;
            pin.Text="Bağlı  ·  "+other;
            while(!stopped) {
                if(host) {
                    int ack=await Task.Run(()=>reader.ReadByte());
                    if(ack==1) sent++;
                    else if(ack!=0) throw new InvalidDataException();
                } else {
                    string text=await Task.Run(()=>Read(reader));
                    if(stopped || DateTime.UtcNow>=expires) return;
                    if(text.Length>0) {
                        Clipboard.SetText(text,TextDataFormat.UnicodeText);
                        sent++;
                    }
                    writer.Write((byte)(text.Length>0?1:0));
                    writer.Flush();
                }
            }
        } catch(Exception) {Finish("Bağlantı kapandı veya kurulamadı. Wi-Fi adreslerini ve karşı uygulamayı kontrol edin.");}
    }
    DateTime last=DateTime.MinValue;
    void Poll() {
        var left=expires-DateTime.UtcNow;
        if(left<=TimeSpan.Zero){Finish("Süre doldu.");return;}
        if(!active) return;
        progress.Text=String.Format("Kalan {0:00}:{1:00}    •    {2} metin aktarıldı\nÖzel bilgi kopyalamadan önce durdurun.",left.Minutes,left.Seconds,sent);
        if(!sending) return;
        try {
            uint now=GetClipboardSequenceNumber();
            string text="";
            if(now!=sequence) {
                var obj=Clipboard.GetDataObject();
                if(obj==null) return;
                if(!obj.GetDataPresent("ExcludeClipboardContentFromMonitorProcessing") &&
                   !obj.GetDataPresent("CanIncludeInClipboardHistory") &&
                   !obj.GetDataPresent("CanUploadToCloudClipboard") &&
                   obj.GetDataPresent(DataFormats.UnicodeText)) {
                    text=obj.GetData(DataFormats.UnicodeText) as string ?? "";
                }
                if(GetClipboardSequenceNumber()!=now) return;
                sequence=now;
                if(Utf8.GetByteCount(text)>Limit) {state.Text="CANLI • 256 KB üstü metin atlandı.";text="";}
            }
            if(text.Length>0 || (DateTime.UtcNow-last).TotalSeconds>=5) {
                Write(writer,text);
                last=DateTime.UtcNow;
            }
        } catch(ExternalException) { /* Another application is briefly holding the clipboard. */ }
          catch(Exception){Finish("Aktarım durdu.");}
    }
    [STAThread] static void Main(string[] args) {
        Application.EnableVisualStyles();
        Application.Run(new OrtakPano(args.Length>0?args[0]:"",args.Length==2 && args[1]=="--wait"));
    }
}
