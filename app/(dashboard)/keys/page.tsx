"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MoreHorizontal, Plus, Search, CheckCircle2, AlertCircle, Trash2, Edit } from "lucide-react"
import { Badge } from "@/components/ui/badge"

// Dummy data
const initialKeys = [
  { id: 1, nickname: "OpenAI Prod", provider: "OpenAI", key: "sk-proj...A8d9", status: "verified", created: "2026-01-15" },
  { id: 2, nickname: "Anthropic Dev", provider: "Anthropic", key: "sk-ant...9f2a", status: "verified", created: "2026-01-20" },
  { id: 3, nickname: "Mistral Test", provider: "Mistral", key: "mis-82...1b3c", status: "invalid", created: "2026-02-01" },
]

export default function KeysPage() {
  const [keys, setKeys] = useState(initialKeys)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [newKey, setNewKey] = useState({ nickname: "", key: "", provider: "Auto-detect" })

  const handleAddKey = () => {
    // Dummy add logic
    const provider = newKey.key.startsWith("sk-ant") ? "Anthropic" : "OpenAI"
    setKeys([...keys, {
      id: keys.length + 1,
      nickname: newKey.nickname,
      provider: provider,
      key: `${newKey.key.substring(0, 6)}...${newKey.key.substring(newKey.key.length - 4)}`,
      status: "verified",
      created: new Date().toISOString().split('T')[0]
    }])
    setIsSheetOpen(false)
    setNewKey({ nickname: "", key: "", provider: "Auto-detect" })
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Keys Management</h1>
        <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
          <SheetTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" /> Add Key
            </Button>
          </SheetTrigger>
          <SheetContent className="w-[400px] sm:w-[540px]">
            <SheetHeader>
              <SheetTitle>Add New Provider Key</SheetTitle>
              <SheetDescription>
                Add your LLM provider API key here. We'll encrypt it and store it securely.
              </SheetDescription>
            </SheetHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="nickname">Nickname</Label>
                <Input
                  id="nickname"
                  placeholder="e.g. OpenAI Production"
                  value={newKey.nickname}
                  onChange={(e) => setNewKey({ ...newKey, nickname: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="key">API Key</Label>
                <div className="relative">
                  <Input
                    id="key"
                    type="password"
                    placeholder="sk-..."
                    value={newKey.key}
                    onChange={(e) => setNewKey({ ...newKey, key: e.target.value })}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Detected Provider: <span className="font-medium text-foreground">{newKey.key.startsWith("sk-ant") ? "Anthropic" : newKey.key.startsWith("sk-") ? "OpenAI" : "Auto-detect"}</span>
                </p>
              </div>
            </div>
            <SheetFooter>
              <Button variant="outline" onClick={() => setIsSheetOpen(false)}>Cancel</Button>
              <Button onClick={handleAddKey}>Verify & Save</Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nickname</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>Key</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[100px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {keys.map((key) => (
              <TableRow key={key.id}>
                <TableCell className="font-medium">{key.nickname}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {/* Placeholder for provider logo */}
                    <div className="h-6 w-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold">
                      {key.provider[0]}
                    </div>
                    {key.provider}
                  </div>
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {key.key}
                </TableCell>
                <TableCell>
                  <Badge variant={key.status === "verified" ? "default" : "destructive"} className={key.status === "verified" ? "bg-green-500 hover:bg-green-600" : ""}>
                    {key.status === "verified" ? (
                      <div className="flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" /> Verified
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" /> Invalid
                      </div>
                    )}
                  </Badge>
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-8 w-8 p-0">
                        <span className="sr-only">Open menu</span>
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Actions</DropdownMenuLabel>
                      <DropdownMenuItem className="gap-2"><Edit className="h-4 w-4" /> Edit</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="gap-2 text-destructive"><Trash2 className="h-4 w-4" /> Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
