import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Activity, CreditCard, Key, Smartphone } from "lucide-react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const activityData = [
  { id: 1, timestamp: "2026-02-10 10:23:45", app: "ChatBot Alpha", provider: "OpenAI", model: "gpt-4", tokens: "120 / 450", cost: "$0.023" },
  { id: 2, timestamp: "2026-02-10 10:22:12", app: "Summarizer", provider: "Anthropic", model: "claude-3-opus", tokens: "4000 / 200", cost: "$0.120" },
  { id: 3, timestamp: "2026-02-10 10:20:05", app: "ChatBot Alpha", provider: "OpenAI", model: "gpt-3.5-turbo", tokens: "50 / 50", cost: "$0.0002" },
  { id: 4, timestamp: "2026-02-10 10:18:30", app: "Code Helper", provider: "Mistral", model: "mistral-large", tokens: "800 / 1200", cost: "$0.008" },
  { id: 5, timestamp: "2026-02-10 10:15:22", app: "Internal Tool", provider: "OpenAI", model: "gpt-4-turbo", tokens: "1500 / 800", cost: "$0.045" },
]

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Tokens</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">1,234,567</div>
            <p className="text-xs text-muted-foreground">+20.1% from last month</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Monthly Cost</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">$12.34</div>
            <p className="text-xs text-muted-foreground">+15% from last month</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Stored Keys</CardTitle>
            <Key className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">12</div>
            <p className="text-xs text-muted-foreground">+2 new keys</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Connected Apps</CardTitle>
            <Smartphone className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">3</div>
            <p className="text-xs text-muted-foreground">Active now</p>
          </CardContent>
        </Card>
      </div>

      {/* Activity Log */}
      <Card className="flex-1">
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>App</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Model</TableHead>
                <TableHead>Tokens (In/Out)</TableHead>
                <TableHead className="text-right">Cost</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activityData.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium text-muted-foreground text-xs">{item.timestamp}</TableCell>
                  <TableCell>{item.app}</TableCell>
                  <TableCell>{item.provider}</TableCell>
                  <TableCell>
                    <span className="inline-flex items-center rounded-md bg-muted px-2 py-1 text-xs font-medium ring-1 ring-inset ring-gray-500/10">
                      {item.model}
                    </span>
                  </TableCell>
                  <TableCell>{item.tokens}</TableCell>
                  <TableCell className="text-right">{item.cost}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
