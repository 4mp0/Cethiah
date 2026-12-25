import { homedir } from "node:os"
import { join } from "node:path"
import { createSignal } from "solid-js"
import { useStorage } from "../context/storage"
import { DialogConfirm } from "../ui/dialog-confirm"
import { useDialog } from "../ui/dialog"
import { DialogPrompt } from "../ui/dialog-prompt"
import { DialogSelect } from "../ui/dialog-select"
import { useToast } from "../ui/toast"
import { run } from "../profile"

type Action = "export" | "import" | "push" | "pull" | "rollback"
type ImportMode = "merge" | "replace"
type Preview = { readonly token: string; readonly message: string; readonly items: string[] }

export function DialogProfile(props: { readonly onClose: () => void }) {
  const dialog = useDialog()
  const toast = useToast()
  const [profile, updateProfile] = useStorage().store<{ repo: string }>("profile-sync", {
    initial: { repo: "" },
  })
  const [busy, setBusy] = createSignal(false)
  const config =
    process.env.OPENCODE_CONFIG_DIR ?? join(process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config"), "opencode")
  const backup = join(homedir(), `cethiah-profile-${new Date().toISOString().replace(/[:.]/g, "-")}.json`)

  function prompt(title: string, value: string, onConfirm: (value: string) => void, subtitle: string) {
    dialog.replace(() => (
      <DialogPrompt
        title={title}
        value={value}
        subtitle={subtitle}
        busy={busy()}
        onConfirm={onConfirm}
        onCancel={() => dialog.replace(() => <DialogProfile onClose={props.onClose} />)}
      />
    ))
  }

  async function preview(action: Action, target = "", mode: ImportMode = "merge") {
    setBusy(true)
    const result = await run([`${action}-preview`, target]).finally(() => setBusy(false))
    if (!result.ok || !("token" in result) || !result.token) {
      toast.error(result.message)
      dialog.replace(() => <DialogProfile onClose={props.onClose} />)
      return
    }
    const current: Preview = { token: result.token, message: result.message, items: result.items }
    dialog.replace(() => (
      <DialogConfirm
        title="Review settings backup"
        message={`${action === "import" || action === "pull" ? `Import mode: ${mode}\n` : ""}${current.message}\n\n${current.items.join("\n")}`}
        label={{ confirm: "continue", cancel: "back" }}
        onConfirm={() => void apply(action, target, current, mode)}
        onCancel={() => queueMicrotask(() => dialog.replace(() => <DialogProfile onClose={props.onClose} />))}
      />
    ))
  }

  async function apply(action: Action, target: string, current: Preview, mode: ImportMode) {
    const operation =
      mode === "replace" && action === "import" ? "replace" : mode === "replace" && action === "pull" ? "pull-replace" : action
    const result = await run([operation, target, current.token])
    if (result.ok) {
      toast.show({ variant: "success", message: result.message })
      return
    }
    toast.error(result.message)
  }

  function importMode(action: "import" | "pull", target: string) {
    dialog.replace(() => (
      <DialogSelect<ImportMode>
        title="Choose import behavior"
        options={[
          { value: "merge", title: "Merge settings", description: "Keep existing definitions when they conflict" },
          { value: "replace", title: "Replace conflicts", description: "Use incoming definitions for conflicting files" },
        ]}
        onCancel={() => dialog.replace(() => <DialogProfile onClose={props.onClose} />)}
        onSelect={(option) => void preview(action, target, option.value)}
      />
    ))
  }

  function github(action: "push" | "pull") {
    if (profile.repo.trim()) {
      if (action === "pull") importMode(action, profile.repo.trim())
      else void preview(action, profile.repo.trim())
      return
    }
    prompt(
      "Private GitHub repository",
      "",
      (value) => {
        void updateProfile((draft) => (draft.repo = value.trim()))
        if (action === "pull") importMode(action, value.trim())
        else void preview(action, value.trim())
      },
      "Enter owner/repo or a GitHub repository URL. Use a private repo and run gh auth login first.",
    )
  }

  return (
    <DialogSelect
      title="Settings backup & sync"
      options={[
        { value: "repo", title: "Private GitHub repository", footer: profile.repo || "not set" },
        { value: "export", title: "Export local backup", footer: backup },
        { value: "import", title: "Import local backup", footer: "Review before applying" },
        { value: "push", title: "Sync to GitHub", footer: profile.repo || "Choose a repository" },
        { value: "pull", title: "Restore from GitHub", footer: profile.repo || "Choose a repository" },
        { value: "rollback", title: "Undo last import", footer: "Local restore point" },
      ]}
      onCancel={props.onClose}
      onSelect={(option) => {
        if (busy()) return
        if (option.value === "repo") {
          prompt(
            "Private GitHub repository",
            profile.repo,
            (value) => {
              void updateProfile((draft) => (draft.repo = value.trim()))
              dialog.replace(() => <DialogProfile onClose={props.onClose} />)
            },
            "Enter owner/repo or a GitHub repository URL. Use a private repo and run gh auth login first.",
          )
          return
        }
        if (option.value === "export") {
          prompt(
            "Export local backup",
            backup,
            (value) => void preview("export", value.trim()),
            `Save an export outside ${config}.`,
          )
          return
        }
        if (option.value === "import") {
          prompt(
            "Import local backup",
            "",
            (value) => importMode("import", value.trim()),
            "Enter an absolute path to a Cethiah JSON backup or an OpenCode config folder.",
          )
          return
        }
        if (option.value === "push" || option.value === "pull") {
          github(option.value)
          return
        }
        void preview("rollback")
      }}
      footerHints={[
        {
          title: "included: agents, MCP, plugins, skills, user config",
          label: "review each preview",
        },
      ]}
    />
  )
}
