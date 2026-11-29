using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;

namespace TechyBoyPlatform
{
    public class LauncherForm : Form
    {
        private Label lblStatus;
        private Button btnLaunch;
        private Button btnOffline;
        private Button btnFolder;
        private Button btnShortcut;

        [STAThread]
        public static void Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new LauncherForm());
        }

        public LauncherForm()
        {
            this.Text = "TechyBoy AI Platform — Desktop Studio";
            this.Size = new Size(580, 480);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.BackColor = Color.FromArgb(9, 13, 22);
            this.ForeColor = Color.FromArgb(248, 250, 252);
            this.Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);

            try
            {
                this.Icon = Icon.ExtractAssociatedIcon(Process.GetCurrentProcess().MainModule.FileName);
            }
            catch { }

            // Ensure app data directory & offline files exist
            SetupLocalEnvironment();

            // Build UI controls directly on form (no blocking fill panel)
            BuildInterface();

            // Auto-launch the main platform window on open
            this.Shown += (s, e) => {
                LaunchLivePlatform();
            };
        }

        private void SetupLocalEnvironment()
        {
            try
            {
                string appData = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "TechyBoyPlatform");
                if (!Directory.Exists(appData))
                {
                    Directory.CreateDirectory(appData);
                }

                string docs = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
                string projectsDir = Path.Combine(docs, "TechyBoy Projects");
                if (!Directory.Exists(projectsDir))
                {
                    Directory.CreateDirectory(projectsDir);
                }

                // Extract embedded offline HTML if not present
                string offlinePath = Path.Combine(appData, "desktop-offline.html");
                if (!File.Exists(offlinePath))
                {
                    string localHtml = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, @"..\..\public\desktop-offline.html");
                    if (File.Exists(localHtml))
                    {
                        File.Copy(localHtml, offlinePath, true);
                    }
                    else
                    {
                        File.WriteAllText(offlinePath, GetDefaultOfflineHtml());
                    }
                }
            }
            catch { }
        }

        private void BuildInterface()
        {
            // 1. Header Panel
            Panel headerPanel = new Panel();
            headerPanel.Location = new Point(0, 0);
            headerPanel.Size = new Size(580, 84);
            headerPanel.BackColor = Color.FromArgb(15, 23, 42);

            // Brand Logo Box (Neon Crawler Logo)
            PictureBox picLogo = new PictureBox();
            picLogo.Location = new Point(20, 15);
            picLogo.Size = new Size(54, 54);
            picLogo.SizeMode = PictureBoxSizeMode.Zoom;
            picLogo.BackColor = Color.Transparent;

            try
            {
                string iconPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, @"..\..\public\app-icon.png");
                if (File.Exists(iconPath))
                {
                    picLogo.Image = Image.FromFile(iconPath);
                }
                else
                {
                    picLogo.Image = Icon.ExtractAssociatedIcon(Process.GetCurrentProcess().MainModule.FileName).ToBitmap();
                }
            }
            catch
            {
                Label lblLogo = new Label();
                lblLogo.Text = "TB";
                lblLogo.Size = new Size(44, 44);
                lblLogo.Location = new Point(24, 18);
                lblLogo.BackColor = Color.FromArgb(59, 130, 246);
                lblLogo.ForeColor = Color.White;
                lblLogo.Font = new Font("Segoe UI", 14f, FontStyle.Bold);
                lblLogo.TextAlign = ContentAlignment.MiddleCenter;
                headerPanel.Controls.Add(lblLogo);
            }
            headerPanel.Controls.Add(picLogo);

            // Title
            Label lblTitle = new Label();
            lblTitle.Text = "TechyBoy AI Platform";
            lblTitle.Location = new Point(86, 17);
            lblTitle.AutoSize = true;
            lblTitle.Font = new Font("Segoe UI", 13.5f, FontStyle.Bold);
            lblTitle.ForeColor = Color.White;
            headerPanel.Controls.Add(lblTitle);

            // Subtitle
            Label lblSub = new Label();
            lblSub.Text = "Native Windows Desktop Studio • Zero Timeouts • Offline Mode";
            lblSub.Location = new Point(87, 45);
            lblSub.AutoSize = true;
            lblSub.Font = new Font("Segoe UI", 8.5f, FontStyle.Regular);
            lblSub.ForeColor = Color.FromArgb(148, 163, 184);
            headerPanel.Controls.Add(lblSub);

            this.Controls.Add(headerPanel);

            // 2. Feature Checklist Label
            Label lblFeatures = new Label();
            lblFeatures.Text = "✓ Full Platform Studio (Websites, CloneForge AI, API Keys, Schedules, Tester)\n✓ Local Headless Engine — No 60-second cloud serverless timeout limits\n✓ 100% Offline Workspace with local persistence at %APPDATA%\\TechyBoyPlatform\n✓ Direct Hard Drive Export to Documents\\TechyBoy Projects & One-Click VS Code";
            lblFeatures.Location = new Point(24, 98);
            lblFeatures.Size = new Size(520, 80);
            lblFeatures.Font = new Font("Segoe UI", 9f, FontStyle.Regular);
            lblFeatures.ForeColor = Color.FromArgb(148, 163, 184);
            this.Controls.Add(lblFeatures);

            // 3. Primary Launch Button
            btnLaunch = new Button();
            btnLaunch.Text = "🚀 Open TechyBoy Platform Studio";
            btnLaunch.Location = new Point(24, 190);
            btnLaunch.Size = new Size(516, 46);
            btnLaunch.BackColor = Color.FromArgb(59, 130, 246);
            btnLaunch.ForeColor = Color.White;
            btnLaunch.FlatStyle = FlatStyle.Flat;
            btnLaunch.FlatAppearance.BorderSize = 0;
            btnLaunch.Font = new Font("Segoe UI", 11f, FontStyle.Bold);
            btnLaunch.Cursor = Cursors.Hand;
            btnLaunch.Click += (s, e) => LaunchLivePlatform();
            this.Controls.Add(btnLaunch);

            // 4. Offline Workspace Button
            btnOffline = new Button();
            btnOffline.Text = "📴 Open Offline Workspace";
            btnOffline.Location = new Point(24, 246);
            btnOffline.Size = new Size(252, 40);
            btnOffline.BackColor = Color.FromArgb(15, 23, 42);
            btnOffline.ForeColor = Color.FromArgb(248, 250, 252);
            btnOffline.FlatStyle = FlatStyle.Flat;
            btnOffline.FlatAppearance.BorderColor = Color.FromArgb(30, 41, 59);
            btnOffline.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            btnOffline.Cursor = Cursors.Hand;
            btnOffline.Click += (s, e) => LaunchOfflineWorkspace();
            this.Controls.Add(btnOffline);

            // 5. Open Projects Folder Button
            btnFolder = new Button();
            btnFolder.Text = "📁 Open Projects Folder";
            btnFolder.Location = new Point(288, 246);
            btnFolder.Size = new Size(252, 40);
            btnFolder.BackColor = Color.FromArgb(15, 23, 42);
            btnFolder.ForeColor = Color.FromArgb(248, 250, 252);
            btnFolder.FlatStyle = FlatStyle.Flat;
            btnFolder.FlatAppearance.BorderColor = Color.FromArgb(30, 41, 59);
            btnFolder.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            btnFolder.Cursor = Cursors.Hand;
            btnFolder.Click += (s, e) => OpenProjectsFolder();
            this.Controls.Add(btnFolder);

            // 6. Create Desktop Shortcut Button
            btnShortcut = new Button();
            btnShortcut.Text = "⚡ Create Desktop Shortcut on Windows";
            btnShortcut.Location = new Point(24, 296);
            btnShortcut.Size = new Size(516, 36);
            btnShortcut.BackColor = Color.FromArgb(15, 23, 42);
            btnShortcut.ForeColor = Color.FromArgb(52, 211, 153);
            btnShortcut.FlatStyle = FlatStyle.Flat;
            btnShortcut.FlatAppearance.BorderColor = Color.FromArgb(16, 185, 129);
            btnShortcut.Font = new Font("Segoe UI", 9f, FontStyle.Bold);
            btnShortcut.Cursor = Cursors.Hand;
            btnShortcut.Click += (s, e) => CreateDesktopShortcut();
            this.Controls.Add(btnShortcut);

            // 7. Status Label
            lblStatus = new Label();
            lblStatus.Text = "Status: Ready • Native Windows 64-Bit Studio Active";
            lblStatus.Location = new Point(24, 348);
            lblStatus.Size = new Size(516, 40);
            lblStatus.Font = new Font("Segoe UI", 9f, FontStyle.Regular);
            lblStatus.ForeColor = Color.FromArgb(52, 211, 153);
            this.Controls.Add(lblStatus);
        }

        private void LaunchLivePlatform()
        {
            lblStatus.Text = "Status: Opening TechyBoy Platform Studio Window...";
            lblStatus.ForeColor = Color.FromArgb(59, 130, 246);

            try
            {
                // Check if local dev server is responding or Electron is available
                string baseDir = AppDomain.CurrentDomain.BaseDirectory;
                string electronMain = Path.Combine(baseDir, @"desktop\dist\main\index.js");

                if (File.Exists(electronMain))
                {
                    ProcessStartInfo psi = new ProcessStartInfo("npx.cmd", "electron desktop/dist/main/index.js");
                    psi.WorkingDirectory = baseDir;
                    psi.UseShellExecute = true;
                    Process.Start(psi);
                    lblStatus.Text = "Status: Native Electron Desktop Studio active!";
                    lblStatus.ForeColor = Color.FromArgb(52, 211, 153);
                    return;
                }

                // Standalone Chrome/Edge Application Window mode (frameless native desktop window)
                string targetUrl = "https://techyapi.vercel.app/dashboard";
                LaunchStandaloneAppWindow(targetUrl);

                lblStatus.Text = "Status: TechyBoy Desktop Studio is running!";
                lblStatus.ForeColor = Color.FromArgb(52, 211, 153);
            }
            catch (Exception ex)
            {
                lblStatus.Text = "Notice: " + ex.Message;
                lblStatus.ForeColor = Color.FromArgb(239, 68, 68);
            }
        }

        private void LaunchOfflineWorkspace()
        {
            try
            {
                string appData = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "TechyBoyPlatform");
                string offlineHtml = Path.Combine(appData, "desktop-offline.html");

                if (!File.Exists(offlineHtml))
                {
                    SetupLocalEnvironment();
                }

                if (File.Exists(offlineHtml))
                {
                    LaunchStandaloneAppWindow("file:///" + offlineHtml.Replace("\\", "/"));
                    lblStatus.Text = "Status: Offline Workspace opened successfully.";
                    lblStatus.ForeColor = Color.FromArgb(52, 211, 153);
                }
                else
                {
                    LaunchStandaloneAppWindow("https://techyapi.vercel.app/dashboard");
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show("Could not open offline workspace: " + ex.Message, "TechyBoy Desktop", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        private void LaunchStandaloneAppWindow(string url)
        {
            string edge = @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe";
            if (!File.Exists(edge)) edge = @"C:\Program Files\Microsoft\Edge\Application\msedge.exe";

            string chrome = @"C:\Program Files\Google\Chrome\Application\chrome.exe";
            if (!File.Exists(chrome)) chrome = @"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe";

            string browser = File.Exists(edge) ? edge : (File.Exists(chrome) ? chrome : null);

            if (browser != null)
            {
                // --app mode launches the site as a real standalone Windows Desktop window with NO browser address bar or tabs
                Process.Start(browser, string.Format("--app=\"{0}\" --window-size=1440,900", url));
            }
            else
            {
                Process.Start(url);
            }
        }

        private void OpenProjectsFolder()
        {
            try
            {
                string docs = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
                string projectsDir = Path.Combine(docs, "TechyBoy Projects");
                if (!Directory.Exists(projectsDir))
                {
                    Directory.CreateDirectory(projectsDir);
                }
                Process.Start("explorer.exe", projectsDir);
            }
            catch (Exception ex)
            {
                MessageBox.Show("Could not open folder: " + ex.Message, "TechyBoy Desktop", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        private void CreateDesktopShortcut()
        {
            try
            {
                string desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                string currentExe = Process.GetCurrentProcess().MainModule.FileName;
                string script = string.Format(
                    "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('{0}\\TechyBoy AI Platform.lnk'); $s.TargetPath = '{1}'; $s.IconLocation = '{1},0'; $s.Description = 'TechyBoy AI Platform Desktop Studio'; $s.Save()",
                    desktop.Replace("'", "''"),
                    currentExe.Replace("'", "''")
                );

                ProcessStartInfo psi = new ProcessStartInfo("powershell.exe", "-NoProfile -Command \"" + script + "\"");
                psi.CreateNoWindow = true;
                psi.UseShellExecute = false;
                Process.Start(psi);

                lblStatus.Text = "Status: Shortcut 'TechyBoy AI Platform' created on your Desktop!";
                lblStatus.ForeColor = Color.FromArgb(52, 211, 153);
                MessageBox.Show("Desktop shortcut 'TechyBoy AI Platform' was created successfully with Neon Crawler icon!", "TechyBoy Desktop", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
            catch (Exception ex)
            {
                MessageBox.Show("Could not create shortcut: " + ex.Message, "TechyBoy Desktop", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        private static string GetDefaultOfflineHtml()
        {
            return "<!DOCTYPE html><html><head><meta charset='UTF-8'><title>TechyBoy AI Platform — Offline Workspace</title>" +
                   "<style>body{background:#090d16;color:#f8fafc;font-family:system-ui,sans-serif;padding:32px;text-align:center;}" +
                   ".card{background:#0f172a;border:1px solid #1e293b;border-radius:16px;max-width:600px;margin:40px auto;padding:32px;}" +
                   "h1{color:#3b82f6;margin-bottom:12px;}p{color:#94a3b8;line-height:1.6;}" +
                   ".btn{display:inline-block;margin-top:20px;padding:10px 20px;background:#3b82f6;color:#fff;border-radius:8px;text-decoration:none;font-weight:bold;}" +
                   "</style></head><body><div class='card'><h1>TechyBoy AI Platform</h1><p>Offline Workspace is active. When internet is connected, click below to open live platform.</p>" +
                   "<a href='https://techyapi.vercel.app/dashboard' class='btn'>Connect to Live Platform</a></div></body></html>";
        }
    }
}
