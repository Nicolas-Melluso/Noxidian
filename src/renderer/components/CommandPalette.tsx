import { useMemo, useState } from "react";

export interface CommandItem {
  id: string;
  title: string;
  hint: string;
  run(): void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  commands: CommandItem[];
  onClose(): void;
}

export function CommandPalette({ isOpen, commands, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const filteredCommands = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return commands;
    }
    return commands.filter((command) =>
      `${command.title} ${command.hint}`.toLowerCase().includes(normalized)
    );
  }, [commands, query]);

  if (!isOpen) {
    return null;
  }

  const run = (command: CommandItem) => {
    command.run();
    setQuery("");
    onClose();
  };

  return (
    <div className="palette-backdrop" onMouseDown={onClose}>
      <section className="command-palette" onMouseDown={(event) => event.stopPropagation()}>
        <input
          autoFocus
          value={query}
          placeholder="Run command"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              onClose();
            }
            if (event.key === "Enter" && filteredCommands[0]) {
              run(filteredCommands[0]);
            }
          }}
        />
        <div className="command-list">
          {filteredCommands.map((command) => (
            <button key={command.id} onClick={() => run(command)}>
              <strong>{command.title}</strong>
              <span>{command.hint}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
