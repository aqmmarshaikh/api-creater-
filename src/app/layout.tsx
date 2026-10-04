import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/auth-context";
import { ToastProvider } from "@/components/ui/toast";
import { ThemeProvider } from "@/context/theme-context";
import { LoadingProvider } from "@/context/loading-context";
import { TechyMascot } from "@/components/mascot/techy-mascot";

export const metadata: Metadata = {
  title: "TechyBoy API Platform — SaaS Developer Infrastructure",
  description: "Create, manage, and securely rate-limit 5-slot API keys with 100-request quotas and 3-day lifetime policies.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                if (typeof window === 'undefined') return;
                var isCoop = function(msg) {
                  if (!msg) return false;
                  var str = typeof msg === 'string' ? msg : (msg.message || (msg.toString ? msg.toString() : ''));
                  return str.indexOf('Cross-Origin-Opener-Policy') !== -1 ||
                         str.indexOf('window.closed') !== -1 ||
                         str.indexOf('window.close') !== -1;
                };
                var origErr = console.error;
                console.error = function() {
                  for (var i = 0; i < arguments.length; i++) {
                    if (isCoop(arguments[i])) return;
                  }
                  origErr.apply(console, arguments);
                };
                var origWarn = console.warn;
                console.warn = function() {
                  for (var i = 0; i < arguments.length; i++) {
                    if (isCoop(arguments[i])) return;
                  }
                  origWarn.apply(console, arguments);
                };
                window.addEventListener('error', function(e) {
                  if (isCoop(e.message) || isCoop(e.error)) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                  }
                }, true);
                window.addEventListener('unhandledrejection', function(e) {
                  if (isCoop(e.reason)) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                  }
                }, true);
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased transition-colors duration-200">
        <ThemeProvider>
          <ToastProvider>
            <LoadingProvider>
              <AuthProvider>
                {children}
                <TechyMascot />
              </AuthProvider>
            </LoadingProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
