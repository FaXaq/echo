import { Plural, Trans } from "@lingui/react/macro";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

export function DeleteFilesOption({
  fileCount,
  checked,
  onCheckedChange,
}: {
  fileCount: number;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  if (fileCount === 0) return null;

  return (
    <div className="flex flex-col gap-1.5">
      <Label className="font-normal">
        <Checkbox checked={checked} onCheckedChange={onCheckedChange} />
        <Plural
          value={fileCount}
          one="Also delete the # file stored here"
          other="Also delete the # files stored here"
        />
      </Label>
      <p className="pl-6 text-xs text-muted-foreground">
        {checked ? (
          <Trans>Shortcuts to files stored elsewhere are only removed.</Trans>
        ) : (
          <Trans>Unchecked, they move to the Drive root.</Trans>
        )}
      </p>
    </div>
  );
}
