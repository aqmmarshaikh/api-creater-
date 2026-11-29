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

        [STAThread]
        public static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new LauncherForm());
        }

        public LauncherForm()
        {
            this.Text = "TechyBoy AI Platform — Desktop Studio";
            this.Size = new Size(540, 420);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.BackColor = Color.FromArgb(9, 13, 22);
            this.ForeColor = Color.FromArgb(248, 250, 252);
            this.Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);

            try
            {
                string iconPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "favicon.ico");
                if (!File.Exists(iconPath))
                {
                    iconPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, @"..\..\public\favicon.ico");
                }
                if (File.Exists(iconPath))
                {
                    this.Icon = new Icon(iconPath);
                }
            }
            catch { }

            InitializeComponents();
        }

        private void InitializeComponents()
        {
            // Header Panel
            Panel headerPanel = new Panel();
            headerPanel.Dock = DockStyle.Top;
            headerPanel.Height = 85;
            headerPanel.BackColor = Color.FromArgb(15, 23, 42);
            this.Controls.Add(headerPanel);

            // Brand Logo Box
            Label lblLogo = new Label();
            lblLogo.Text = "TB";
            lblLogo.Size = new Size(42, 42);
            lblLogo.Location = new Point(24, 20);
            lblLogo.BackColor = Color.FromArgb(59, 130, 246);
            lblLogo.ForeColor = Color.White;
            lblLogo.Font = new Font("Segoe UI", 14f, FontStyle.Bold);
            lblLogo.TextAlign = ContentAlignment.MiddleCenter;
            headerPanel.Controls.Add(lblLogo);

            // Title
            Label lblTitle = new Label();
            lblTitle.Text = "TechyBoy AI Platform";
            lblTitle.Location = new Point(78, 18);
            lblTitle.AutoSize = true;
            lblTitle.Font = new Font("Segoe UI", 13f, FontStyle.Bold);
            lblTitle.ForeColor = Color.White;
            headerPanel.Controls.Add(lblTitle);

            // Subtitle
            Label lblSub = new Label();
            lblSub.Text = "Native Windows Desktop Studio • Zero Timeouts • Offline Mode";
            lblSub.Location = new Point(79, 44);
            lblSub.AutoSize = true;
            lblSub.Font = new Font("Segoe UI", 8.5f, FontStyle.Regular);
            lblSub.ForeColor = Color.FromArgb(148, 163, 184);
            headerPanel.Controls.Add(lblSub);

            // Main Content Container
            Panel contentPanel = new Panel();
            contentPanel.Dock = DockStyle.Fill;
            contentPanel.Padding = new Padding(24);
            this.Controls.Add(contentPanel);

            // Features Checklist
            Label lblFeatures = new Label();
            lblFeatures.Text = "✓ Full Platform Studio (Websites, CloneForge, APIs, Tester)\n✓ Local Headless Chromium (No 60-Second Serverless Caps)\n✓ Local JSON Storage at %APPDATA%\\techyapi-offline-store.json\n✓ Direct Filesystem Folder Export & One-Click VS Code Launch";
            lblFeatures.Location = new Point(24, 105);
            lblFeatures.Size = new Size(480, 80);
            lblFeatures.Font = new Font("Segoe UI", 9f, FontStyle.Regular);
            lblFeatures.ForeColor = Color.FromArgb(148, 163, 184);
            this.Controls.Add(lblFeatures);

            // Primary Launch Button
            btnLaunch = new Button();
            btnLaunch.Text = "🚀 Launch TechyBoy Desktop Studio";
            btnLaunch.Location = new Point(24, 200);
            btnLaunch.Size = new Size(476, 46);
            btnLaunch.BackColor = Color.FromArgb(59, 130, 246);
            btnLaunch.ForeColor = Color.White;
            btnLaunch.FlatStyle = FlatStyle.Flat;
            btnLaunch.FlatAppearance.BorderSize = 0;
            btnLaunch.Font = new Font("Segoe UI", 10.5f, FontStyle.Bold);
            btnLaunch.Cursor = Cursors.Hand;
            btnLaunch.Click += BtnLaunch_Click;
            this.Controls.Add(btnLaunch);

            // Offline Workspace Button
            btnOffline = new Button();
            btnOffline.Text = "📴 Open Offline Workspace";
            btnOffline.Location = new Point(24, 256);
            btnOffline.Size = new Size(232, 38);
            btnOffline.BackColor = Color.FromArgb(15, 23, 42);
            btnOffline.ForeColor = Color.FromArgb(248, 250, 252);
            btnOffline.FlatStyle = FlatStyle.Flat;
            btnOffline.FlatAppearance.BorderColor = Color.FromArgb(30, 41, 59);
            btnOffline.Font = new Font("Segoe UI", 9f, FontStyle.Bold);
            btnOffline.Cursor = Cursors.Hand;
            btnOffline.Click += BtnOffline_Click;
            this.Controls.Add(btnOffline);

            // Open Projects Folder Button
            btnFolder = new Button();
            btnFolder.Text = "📁 Open Projects Folder";
            btnFolder.Location = new Point(268, 256);
            btnFolder.Size = new Size(232, 38);
            btnFolder.BackColor = Color.FromArgb(15, 23, 42);
            btnFolder.ForeColor = Color.FromArgb(248, 250, 252);
            btnFolder.FlatStyle = FlatStyle.Flat;
            btnFolder.FlatAppearance.BorderColor = Color.FromArgb(30, 41, 59);
            btnFolder.Font = new Font("Segoe UI", 9f, FontStyle.Bold);
            btnFolder.Cursor = Cursors.Hand;
            btnFolder.Click += BtnFolder_Click;
            this.Controls.Add(btnFolder);

            // Status Bar
            lblStatus = new Label();
            lblStatus.Text = "Status: Ready • Native Windows 64-Bit Studio";
            lblStatus.Location = new Point(24, 340);
            lblStatus.AutoSize = true;
            lblStatus.Font = new Font("Segoe UI", 8.5f, FontStyle.Regular);
            lblStatus.ForeColor = Color.FromArgb(52, 211, 153);
            this.Controls.Add(lblStatus);
        }

        private void BtnLaunch_Click(object sender, EventArgs e)
        {
            lblStatus.Text = "Status: Initializing Native App Window...";
            lblStatus.ForeColor = Color.FromArgb(59, 130, 246);

            try
            {
                string baseDir = AppDomain.CurrentDomain.BaseDirectory;
                string electronMain = Path.Combine(baseDir, @"desktop\dist\main\index.js");

                // Check if running from cloned repository with Electron
                if (File.Exists(electronMain))
                {
                    ProcessStartInfo psi = new ProcessStartInfo("npx.cmd", "electron desktop/dist/main/index.js");
                    psi.WorkingDirectory = baseDir;
                    psi.UseShellExecute = true;
                    Process.Start(psi);
                    lblStatus.Text = "Status: Native Electron Studio launched successfully!";
                    lblStatus.ForeColor = Color.FromArgb(52, 211, 153);
                    return;
                }

                // If standalone, launch in frameless native Edge/Chrome application mode
                string edgePath = @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe";
                if (!File.Exists(edgePath))
                {
                    edgePath = @"C:\Program Files\Microsoft\Edge\Application\msedge.exe";
                }

                string targetUrl = "https://techyapi.vercel.app/dashboard";

                if (File.Exists(edgePath))
                {
                    Process.Start(edgePath, string.Format("--app=\"{0}\" --window-size=1440,900", targetUrl));
                }
                else
                {
                    Process.Start(targetUrl);
                }

                lblStatus.Text = "Status: Native Desktop App Window active!";
                lblStatus.ForeColor = Color.FromArgb(52, 211, 153);
            }
            catch (Exception ex)
            {
                lblStatus.Text = "Error: " + ex.Message;
                lblStatus.ForeColor = Color.FromArgb(239, 68, 68);
            }
        }

        private void BtnOffline_Click(object sender, EventArgs e)
        {
            try
            {
                string baseDir = AppDomain.CurrentDomain.BaseDirectory;
                string offlineHtml = Path.Combine(baseDir, @"public\desktop-offline.html");

                if (!File.Exists(offlineHtml))
                {
                    offlineHtml = Path.Combine(baseDir, "desktop-offline.html");
                }

                if (File.Exists(offlineHtml))
                {
                    string edgePath = @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe";
                    if (!File.Exists(edgePath))
                    {
                        edgePath = @"C:\Program Files\Microsoft\Edge\Application\msedge.exe";
                    }

                    if (File.Exists(edgePath))
                    {
                        Process.Start(edgePath, string.Format("--app=\"file:///{0}\" --window-size=1280,820", offlineHtml.Replace("\\", "/")));
                    }
                    else
                    {
                        Process.Start(offlineHtml);
                    }
                }
                else
                {
                    Process.Start("https://techyapi.vercel.app/dashboard");
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show("Could not open offline workspace: " + ex.Message, "TechyBoy Desktop", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        private void BtnFolder_Click(object sender, EventArgs e)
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
    }
}
