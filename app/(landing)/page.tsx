import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Shield, Key, Lock, Activity, Zap, CheckCircle2, ArrowRight, Menu, X, Terminal, Globe, Smartphone, BarChart3 } from "lucide-react"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

export default async function LandingPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (session) redirect("/dashboard")
  return (
    <div className="flex flex-col w-full">
      {/* Navbar */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 md:px-6 flex h-16 items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-xl">
            <Image src="/logo.png" alt="1LLM" width={24} height={24} />
            <span>1LLM</span>
          </div>
          <nav className="hidden md:flex gap-6 text-sm font-medium">
            <Link href="#features" className="hover:text-primary transition-colors">Features</Link>
            <Link href="#solution" className="hover:text-primary transition-colors">Solution</Link>
            <Link href="#how-it-works" className="hover:text-primary transition-colors">How It Works</Link>
            <Link href="#pricing" className="hover:text-primary transition-colors">Pricing</Link>
          </nav>
          <div className="flex items-center gap-4">
            <Link href="/login" className="text-sm font-medium hover:underline underline-offset-4 hidden sm:block">
              Sign In
            </Link>
            <Button render={<Link href="/register" />}>
              Get Started
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="w-full py-12 md:py-24 lg:py-32 xl:py-48 border-b">
        <div className="container mx-auto px-4 md:px-6">
          <div className="grid gap-6 lg:grid-cols-[1fr_400px] lg:gap-12 xl:grid-cols-[1fr_600px]">
            <div className="flex flex-col justify-center space-y-4">
              <div>
                <div className="inline-flex items-center rounded-lg bg-muted px-3 py-1 text-sm font-medium w-auto">
                  <Badge variant="secondary" className="mr-2">New</Badge>
                  The Secure Passport for AI Apps
                </div>
              </div>
              <h1 className="text-3xl font-bold tracking-tighter sm:text-5xl xl:text-6xl/none">
                One Key to Unlock Every AI App
              </h1>
              <p className="max-w-[600px] text-muted-foreground md:text-xl">
                Store your provider keys once in your secure 1LLM vault. Connect to any supported AI app instantly without ever exposing your secrets again.
              </p>
              <p className="max-w-[600px] text-muted-foreground md:text-xl">
                Effortless for you. Seamless for developers.
              </p>
              <div className="flex flex-col gap-2 min-[400px]:flex-row">
                <Button size="lg" className="gap-2">
                  Get Your Passport <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
              <div className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">1,000+</span> users trust 1LLM. OpenRouter compatible.
              </div>
            </div>
            <div className="mx-auto aspect-video overflow-hidden rounded-xl border bg-muted/50 object-cover object-center sm:w-full lg:order-last">
              {/* Abstract Dashboard Visual */}
              <div className="w-full h-full bg-background p-6 flex flex-col gap-4 relative">
                <div className="absolute inset-0 bg-gradient-to-tr from-primary/5 via-transparent to-transparent pointer-events-none" />
                <div className="flex items-center justify-between border-b pb-4">
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-3 rounded-full bg-red-500" />
                    <div className="h-3 w-3 rounded-full bg-yellow-500" />
                    <div className="h-3 w-3 rounded-full bg-green-500" />
                  </div>
                  <div className="h-2 w-20 rounded-full bg-muted" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-lg border bg-card p-4 space-y-2">
                    <div className="h-2 w-12 rounded bg-muted" />
                    <div className="text-2xl font-bold">12 Apps</div>
                  </div>
                  <div className="rounded-lg border bg-card p-4 space-y-2">
                    <div className="h-2 w-12 rounded bg-muted" />
                    <div className="text-2xl font-bold">Safe</div>
                  </div>
                </div>
                <div className="rounded-lg border bg-card p-4 flex-1 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded bg-primary/20" />
                    <div className="space-y-1">
                      <div className="h-2 w-24 rounded bg-muted" />
                      <div className="h-2 w-16 rounded bg-muted/50" />
                    </div>
                    <div className="ml-auto h-4 w-8 rounded-full bg-green-100" />
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded bg-primary/20" />
                    <div className="space-y-1">
                      <div className="h-2 w-24 rounded bg-muted" />
                      <div className="h-2 w-16 rounded bg-muted/50" />
                    </div>
                    <div className="ml-auto h-4 w-8 rounded-full bg-green-100" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Social Proof */}
      <section className="w-full py-12 md:py-24 bg-muted/50">
        <div className="container mx-auto px-4 md:px-6">
          <p className="text-center text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-8">
            Trusted by modern engineering teams
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 items-center justify-center opacity-70 grayscale hover:grayscale-0 transition-all duration-500">
            {/* Placeholders for logos */}
            <div className="flex items-center justify-center font-bold text-xl">Acme Corp</div>
            <div className="flex items-center justify-center font-bold text-xl">Vercel</div>
            <div className="flex items-center justify-center font-bold text-xl">Stripe</div>
            <div className="flex items-center justify-center font-bold text-xl">Raycast</div>
            <div className="flex items-center justify-center font-bold text-xl hidden lg:flex">Linear</div>
          </div>
        </div>
      </section>

      {/* Dual Personas */}
      <section className="w-full py-12 md:py-24">
        <div className="container mx-auto px-4 md:px-6">
          <div className="grid md:grid-cols-2 gap-12 lg:gap-24">
            <div className="flex flex-col space-y-4">
              <div className="inline-block rounded-full bg-blue-100 px-3 py-1 text-sm font-medium text-blue-700 w-fit">For People</div>
              <h2 className="text-3xl font-bold tracking-tighter">No More Copy-Pasting Keys</h2>
              <p className="text-muted-foreground text-lg">
                Tired of hunting for your OpenAI key every time you try a new AI tool? With 1LLM, you sign in once, and we handle the rest. It's like "Sign in with Google" but for your AI models.
              </p>
              <ul className="space-y-3 pt-4">
                <li className="flex items-center gap-3">
                  <div className="h-6 w-6 rounded-full bg-green-100 flex items-center justify-center text-green-600"><CheckCircle2 className="h-4 w-4" /></div>
                  <span className="font-medium">Secure your digital wallet</span>
                </li>
                <li className="flex items-center gap-3">
                  <div className="h-6 w-6 rounded-full bg-green-100 flex items-center justify-center text-green-600"><CheckCircle2 className="h-4 w-4" /></div>
                  <span className="font-medium">Revoke access anytime</span>
                </li>
                <li className="flex items-center gap-3">
                  <div className="h-6 w-6 rounded-full bg-green-100 flex items-center justify-center text-green-600"><CheckCircle2 className="h-4 w-4" /></div>
                  <span className="font-medium">Track your spending in one place</span>
                </li>
              </ul>
            </div>
            <div className="flex flex-col space-y-4">
              <div className="inline-block rounded-full bg-purple-100 px-3 py-1 text-sm font-medium text-purple-700 w-fit">For Developers</div>
              <h2 className="text-3xl font-bold tracking-tighter">Zero-Friction Onboarding</h2>
              <p className="text-muted-foreground text-lg">
                Stop asking users to paste sensitive API keys. Integrate 1LLM's OAuth flow and let users bring their own models securely without the UX friction.
              </p>
              <ul className="space-y-3 pt-4">
                <li className="flex items-center gap-3">
                  <div className="h-6 w-6 rounded-full bg-green-100 flex items-center justify-center text-green-600"><CheckCircle2 className="h-4 w-4" /></div>
                  <span className="font-medium">Standard OAuth 2.0 flow</span>
                </li>
                <li className="flex items-center gap-3">
                  <div className="h-6 w-6 rounded-full bg-green-100 flex items-center justify-center text-green-600"><CheckCircle2 className="h-4 w-4" /></div>
                  <span className="font-medium">OpenRouter Compatible API</span>
                </li>
                <li className="flex items-center gap-3">
                  <div className="h-6 w-6 rounded-full bg-green-100 flex items-center justify-center text-green-600"><CheckCircle2 className="h-4 w-4" /></div>
                  <span className="font-medium">Drop-in SDKs for Next.js, Python, & Node</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="w-full py-12 md:py-24 lg:py-32">
        <div className="container mx-auto px-4 md:px-6">
          <div className="flex flex-col items-center justify-center space-y-4 text-center">
            <div className="inline-block rounded-lg bg-muted px-3 py-1 text-sm">Features</div>
            <h2 className="text-3xl font-bold tracking-tighter sm:text-5xl">Complete Control Over Your AI Stack</h2>
            <p className="max-w-[900px] text-muted-foreground md:text-xl/relaxed lg:text-base/relaxed xl:text-xl/relaxed">
              We provide the infrastructure to manage, secure, and monitor your LLM usage across every application you use.
            </p>
          </div>
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 mt-12">
            <div className="flex flex-col items-center space-y-2 rounded-lg border p-6 shadow-sm">
              <div className="p-3 rounded-full bg-primary/10 text-primary">
                <Key className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">Universal Key Vault</h3>
              <p className="text-sm text-muted-foreground text-center">
                Store keys for OpenAI, Anthropic, Mistral, and more in one encrypted, secure location.
              </p>
            </div>
            <div className="flex flex-col items-center space-y-2 rounded-lg border p-6 shadow-sm">
              <div className="p-3 rounded-full bg-primary/10 text-primary">
                <Lock className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">Zero-Exposure OAuth</h3>
              <p className="text-sm text-muted-foreground text-center">
                Authorize apps to use your models without ever revealing your raw API keys to them.
              </p>
            </div>
            <div className="flex flex-col items-center space-y-2 rounded-lg border p-6 shadow-sm">
              <div className="p-3 rounded-full bg-primary/10 text-primary">
                <Activity className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">Real-time Analytics</h3>
              <p className="text-sm text-muted-foreground text-center">
                Track token usage and costs per application. Spot anomalies before they break the bank.
              </p>
            </div>
            <div className="flex flex-col items-center space-y-2 rounded-lg border p-6 shadow-sm">
              <div className="p-3 rounded-full bg-primary/10 text-primary">
                <Zap className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">Rate Limiting</h3>
              <p className="text-sm text-muted-foreground text-center">
                Set custom spend limits for each connected application to prevent runaway costs.
              </p>
            </div>
            <div className="flex flex-col items-center space-y-2 rounded-lg border p-6 shadow-sm">
              <div className="p-3 rounded-full bg-primary/10 text-primary">
                <Shield className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">Enterprise Security</h3>
              <p className="text-sm text-muted-foreground text-center">
                SOC2 compliant infrastructure with AES-256 encryption for all stored credentials.
              </p>
            </div>
            <div className="flex flex-col items-center space-y-2 rounded-lg border p-6 shadow-sm">
              <div className="p-3 rounded-full bg-primary/10 text-primary">
                <Globe className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">OpenRouter Compatible</h3>
              <p className="text-sm text-muted-foreground text-center">
                Drop-in replacement for any app that supports OpenRouter or standard OpenAI SDKs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Solution */}
      <section id="solution" className="w-full py-12 md:py-24 bg-muted/30">
        <div className="container mx-auto px-4 md:px-6">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-4">
              <h2 className="text-3xl font-bold tracking-tighter sm:text-4xl">One Dashboard to Rule Them All</h2>
              <p className="text-muted-foreground md:text-lg">
                Stop hunting through emails and settings pages to find where your keys are used. 1LLM gives you a centralized command center for your entire AI footprint.
              </p>
              <ul className="grid gap-2 py-4">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                  <span>Visualize spend across all providers</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                  <span>Revoke access instantly with one click</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                  <span>Audit logs for every generation request</span>
                </li>
              </ul>
              <Button variant="outline" size="lg">Explore the Dashboard</Button>
            </div>
            <div className="rounded-xl border bg-background shadow-2xl p-2 md:p-4 rotate-1 hover:rotate-0 transition-transform duration-500">
              {/* Mockup of Key Management */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b pb-4">
                  <div className="font-semibold">Active Keys</div>
                  <Button size="sm">Add Key</Button>
                </div>
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded-lg border bg-muted/20">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold">
                        {i === 1 ? 'OA' : i === 2 ? 'AN' : 'MI'}
                      </div>
                      <div>
                        <div className="font-medium text-sm"> Production Key {i}</div>
                        <div className="text-xs text-muted-foreground">sk-proj...8s9d</div>
                      </div>
                    </div>
                    <Badge variant={i === 3 ? "destructive" : "default"}>{i === 3 ? "Revoked" : "Active"}</Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="w-full py-12 md:py-24 border-y">
        <div className="container mx-auto px-4 md:px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div className="space-y-2">
              <h3 className="text-4xl font-bold tracking-tighter">1M+</h3>
              <p className="text-sm text-muted-foreground uppercase tracking-wide">Requests Secured</p>
            </div>
            <div className="space-y-2">
              <h3 className="text-4xl font-bold tracking-tighter">10k+</h3>
              <p className="text-sm text-muted-foreground uppercase tracking-wide">Keys Managed</p>
            </div>
            <div className="space-y-2">
              <h3 className="text-4xl font-bold tracking-tighter">$500k</h3>
              <p className="text-sm text-muted-foreground uppercase tracking-wide">Spend Tracked</p>
            </div>
            <div className="space-y-2">
              <h3 className="text-4xl font-bold tracking-tighter">99.99%</h3>
              <p className="text-sm text-muted-foreground uppercase tracking-wide">Uptime</p>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="w-full py-12 md:py-24 lg:py-32">
        <div className="container mx-auto px-4 md:px-6">
          <div className="flex flex-col items-center justify-center space-y-4 text-center mb-12">
            <h2 className="text-3xl font-bold tracking-tighter sm:text-5xl">Why Developers Choose 1LLM</h2>
            <p className="max-w-[900px] text-muted-foreground md:text-xl">
              Focus on building your product, not managing credentials.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            <div className="bg-card p-8 rounded-xl border shadow-sm">
              <div className="h-12 w-12 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center mb-6">
                <Shield className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold mb-3">Eliminate Key Leaks</h3>
              <p className="text-muted-foreground">
                Never hardcode secrets or share them in Slack again. Centralize management and rotate keys without deploying code.
              </p>
            </div>
            <div className="bg-card p-8 rounded-xl border shadow-sm">
              <div className="h-12 w-12 bg-purple-100 text-purple-600 rounded-lg flex items-center justify-center mb-6">
                <BarChart3 className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold mb-3">Cost Transparency</h3>
              <p className="text-muted-foreground">
                Know exactly which app is spending what. Allocate budgets per project and get alerts before you hit limits.
              </p>
            </div>
            <div className="bg-card p-8 rounded-xl border shadow-sm">
              <div className="h-12 w-12 bg-green-100 text-green-600 rounded-lg flex items-center justify-center mb-6">
                <Terminal className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold mb-3">Developer First</h3>
              <p className="text-muted-foreground">
                Built by devs for devs. Comprehensive API, CLI tools, and drop-in SDKs make integration a breeze.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="w-full py-12 md:py-24 bg-muted/50">
        <div className="container mx-auto px-4 md:px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tighter sm:text-4xl">Connect in 3 Simple Steps</h2>
            <p className="text-muted-foreground mt-4 text-lg">No more hunting for keys. Just secure, click, and generate.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8 relative">
            <div className="flex flex-col items-center text-center p-6 bg-background rounded-xl shadow-sm border">
              <div className="h-16 w-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6">
                <Key className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-bold mb-2">1. Store Your Keys</h3>
              <p className="text-muted-foreground">Add your provider keys (OpenAI, Anthropic) to your secure 1LLM vault once.</p>
            </div>
            <div className="flex flex-col items-center text-center p-6 bg-background rounded-xl shadow-sm border">
              <div className="h-16 w-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6">
                <Smartphone className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-bold mb-2">2. Connect App</h3>
              <p className="text-muted-foreground">When an app asks for a key, choose "Connect with 1LLM" instead.</p>
            </div>
            <div className="flex flex-col items-center text-center p-6 bg-background rounded-xl shadow-sm border">
              <div className="h-16 w-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-bold mb-2">3. Approve Access</h3>
              <p className="text-muted-foreground">Grant permission and set limits. The app gets a temporary token, not your key.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Integrations */}
      <section className="w-full py-12 md:py-24">
        <div className="container mx-auto px-4 md:px-6 text-center">
          <h2 className="text-3xl font-bold tracking-tighter mb-12">Works With Your Favorite Providers</h2>
          <div className="flex flex-wrap justify-center gap-6">
            {['OpenAI', 'Anthropic', 'Mistral AI', 'Google Gemini', 'Perplexity', 'Together AI', 'Groq', 'Cohere'].map((provider) => (
              <div key={provider} className="flex items-center px-6 py-3 rounded-full border bg-muted/30 font-medium">
                {provider}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="w-full py-12 md:py-24 lg:py-32 bg-muted/30">
        <div className="container mx-auto px-4 md:px-6">
          <div className="flex flex-col items-center justify-center space-y-4 text-center mb-12">
            <h2 className="text-3xl font-bold tracking-tighter sm:text-5xl">Transparent, Simple Pricing</h2>
            <p className="max-w-[900px] text-muted-foreground md:text-xl">
              Pay for what you use. No monthly fees. No markups.
            </p>
          </div>
          <div className="mx-auto max-w-md">
            <div className="rounded-xl border bg-background shadow-lg overflow-hidden">
              <div className="p-6 md:p-8 text-center border-b">
                <h3 className="text-2xl font-bold">Pay-as-you-go</h3>
                <div className="mt-4 flex items-baseline justify-center gap-1">
                  <span className="text-5xl font-extrabold tracking-tight">$0.10</span>
                  <span className="text-muted-foreground font-medium">/ 1M tokens</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Flat routing fee. No hidden markup on provider prices.
                </p>
              </div>
              <div className="p-6 md:p-8 space-y-4">
                <ul className="space-y-3 text-sm">
                  <li className="flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
                    <span className="font-medium">10M tokens/month free</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
                    <span>Bring your own keys</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
                    <span>No monthly subscription fee</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
                    <span>Unlimited connected apps</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
                    <span>Real-time cost tracking</span>
                  </li>
                </ul>
                <div className="pt-4">
                  <Button className="w-full" size="lg">Start for Free</Button>
                  <p className="mt-4 text-xs text-center text-muted-foreground">
                    That's roughly 100 Harry Potter books before you pay a dime.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="w-full py-12 md:py-24 bg-muted/30">
        <div className="container mx-auto px-4 md:px-6">
          <h2 className="text-3xl font-bold tracking-tighter text-center mb-12">Loved by Developers</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { name: "Sarah Chen", role: "Senior Engineer", quote: "I used to dread managing API keys for our 5 different AI tools. 1LLM solved it instantly." },
              { name: "Mark Davis", role: "CTO, TechStart", quote: "The visibility into costs is a game changer. We cut our AI spend by 30% just by seeing where the money was going." },
              { name: "Alex Rivera", role: "Indie Hacker", quote: "Finally, I can try new AI apps without worrying about my keys getting leaked. Essential tool." }
            ].map((t, i) => (
              <div key={i} className="bg-background p-6 rounded-xl border shadow-sm">
                <div className="flex items-center gap-1 mb-4">
                  {[1, 2, 3, 4, 5].map(star => <div key={star} className="text-yellow-400">★</div>)}
                </div>
                <p className="text-muted-foreground mb-6">"{t.quote}"</p>
                <div className="flex items-center gap-3">
                  <Avatar>
                    <AvatarFallback>{t.name[0]}</AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="font-semibold text-sm">{t.name}</div>
                    <div className="text-xs text-muted-foreground">{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="w-full py-12 md:py-24">
        <div className="container mx-auto px-4 md:px-6 max-w-3xl">
          <h2 className="text-3xl font-bold tracking-tighter text-center mb-12">Frequently Asked Questions</h2>
          <Accordion className="w-full">
            <AccordionItem value="item-1">
              <AccordionTrigger>Is 1LLM secure?</AccordionTrigger>
              <AccordionContent>
                Yes. We use industry-standard AES-256 encryption for all stored keys. Your keys are decrypted only at the moment of making a request to the provider, and are never exposed to the client application.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-2">
              <AccordionTrigger>Does it add latency?</AccordionTrigger>
              <AccordionContent>
                Our proxy layer is deployed on the edge and adds negligible latency (typically &lt;20ms) to your requests.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-3">
              <AccordionTrigger>Can I use it for personal projects?</AccordionTrigger>
              <AccordionContent>
                Absolutely. 1LLM is free for individuals with up to 3 connected apps. We have paid plans for teams and enterprises needing more.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-4">
              <AccordionTrigger>Which models are supported?</AccordionTrigger>
              <AccordionContent>
                We support any model available through OpenRouter, OpenAI, Anthropic, and other major providers. If it has an API, we can likely support it.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </section>

      {/* CTV (Call To Value) */}
      <section className="w-full py-24 bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 md:px-6 text-center space-y-6">
          <h2 className="text-4xl font-bold tracking-tighter">Ready to secure your AI stack?</h2>
          <p className="text-xl opacity-90 max-w-[600px] mx-auto">
            Join thousands of developers who sleep better at night knowing their keys are safe.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
            <Button size="lg" variant="secondary" className="gap-2 text-primary font-bold">
              Create Free Account <ArrowRight className="h-4 w-4" />
            </Button>
            <Button size="lg" variant="outline" className="bg-transparent border-primary-foreground text-primary-foreground hover:bg-primary-foreground/10">
              Contact Sales
            </Button>
          </div>
          <p className="text-sm opacity-70">No credit card required. Cancel anytime.</p>
        </div>
      </section>

      {/* Footer */}
      <footer className="w-full py-12 border-t bg-muted/20">
        <div className="container mx-auto px-4 md:px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
            <div className="space-y-4">
              <div className="flex items-center gap-2 font-bold text-xl">
                <Image src="/logo.png" alt="1LLM" width={24} height={24} />
                <span>1LLM</span>
              </div>
              <p className="text-sm text-muted-foreground">
                The universal API key vault for the AI era. Secure, monitor, and control your LLM access.
              </p>
            </div>
            <div className="space-y-4">
              <h4 className="font-bold">Product</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="#" className="hover:text-foreground">Features</Link></li>
                <li><Link href="#" className="hover:text-foreground">Integrations</Link></li>
                <li><Link href="#" className="hover:text-foreground">Pricing</Link></li>
                <li><Link href="#" className="hover:text-foreground">Changelog</Link></li>
              </ul>
            </div>
            <div className="space-y-4">
              <h4 className="font-bold">Resources</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="#" className="hover:text-foreground">Documentation</Link></li>
                <li><Link href="#" className="hover:text-foreground">API Reference</Link></li>
                <li><Link href="#" className="hover:text-foreground">Community</Link></li>
                <li><Link href="#" className="hover:text-foreground">Blog</Link></li>
              </ul>
            </div>
            <div className="space-y-4">
              <h4 className="font-bold">Company</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="#" className="hover:text-foreground">About</Link></li>
                <li><Link href="#" className="hover:text-foreground">Careers</Link></li>
                <li><Link href="#" className="hover:text-foreground">Legal</Link></li>
                <li><Link href="#" className="hover:text-foreground">Contact</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-muted-foreground">
            <p>© 2026 1LLM Inc. All rights reserved.</p>
            <div className="flex gap-4">
              <Link href="#" className="hover:text-foreground">Privacy Policy</Link>
              <Link href="#" className="hover:text-foreground">Terms of Service</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
