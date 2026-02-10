"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { ChevronRight, Trash2 } from "lucide-react"

// Dummy data
const apps = [
  {
    id: 1,
    name: "Cursor IDE",
    logo: "/placeholder.png",
    providers: ["OpenAI", "Anthropic"],
    connectedAt: "2026-02-01",
    tokensUsed: "125k",
    status: "active"
  },
  {
    id: 2,
    name: "Linear Copilot",
    logo: "/placeholder.png",
    providers: ["OpenAI"],
    connectedAt: "2026-01-25",
    tokensUsed: "45k",
    status: "active"
  },
  {
    id: 3,
    name: "Vercel AI SDK",
    logo: "/placeholder.png",
    providers: ["Mistral", "OpenAI"],
    connectedAt: "2026-02-05",
    tokensUsed: "12k",
    status: "revoked"
  },
]

export default function AppsPage() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Connected Apps</h1>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>App Name</TableHead>
              <TableHead>Access</TableHead>
              <TableHead>Connected</TableHead>
              <TableHead>Usage (Cycle)</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[100px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {apps.map((app) => (
              <TableRow key={app.id} className="cursor-pointer hover:bg-muted/50">
                <TableCell>
                  <Link href={`/apps/${app.id}`} className="flex items-center gap-3">
                    <Avatar className="h-9 w-9 rounded-md border">
                      <AvatarImage src={app.logo} alt={app.name} />
                      <AvatarFallback>{app.name.substring(0, 2)}</AvatarFallback>
                    </Avatar>
                    <span className="font-medium">{app.name}</span>
                  </Link>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    {app.providers.map(p => (
                      <Badge key={p} variant="secondary" className="text-xs font-normal">
                        {p}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">{app.connectedAt}</TableCell>
                <TableCell>{app.tokensUsed}</TableCell>
                <TableCell>
                  <Badge variant={app.status === 'active' ? 'default' : 'secondary'}>
                    {app.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-end gap-2">
                    <Button variant="ghost" size="icon" asChild>
                      <Link href={`/apps/${app.id}`}>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
