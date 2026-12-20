import { ScrollArea } from "@/components/ui/scroll-area";

export function NameList({
  title,
  items,
}: {
  title: React.ReactNode;
  items: [id: string, name: string][];
}) {
  if (items.length === 0) return null;
  return (
    <div className="flex min-w-0 flex-col gap-1 text-sm">
      <p className="m-0 font-medium">{title}</p>
      <ScrollArea className="max-h-28">
        <ul className="m-0 list-disc ps-5 pe-3">
          {items.map(([id, name]) => (
            <li key={id} className="m-0 break-words">
              {name}
            </li>
          ))}
        </ul>
      </ScrollArea>
    </div>
  );
}
