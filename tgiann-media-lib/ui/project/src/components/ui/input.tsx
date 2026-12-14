import type { InputHTMLAttributes, ReactNode, Ref } from "react";
import { cn } from "@/lib/utils";
import { MagnifyingGlassIcon, XmarkIcon } from "@/components/icons";
import { useLang } from "@/hooks/useLang";

export type InputVariant = "dialog" | "filter";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  /** dialog = Figma dialog input (r .4vh), filter = editor filter bar field (r .8vh) */
  variant?: InputVariant;
  /** Right-side slot inside the field (unit text, icon button) */
  end?: ReactNode;
  /** Wrapper classes (width/layout) */
  className?: string;
  inputClassName?: string;
  ref?: Ref<HTMLInputElement>;
}

const shells: Record<InputVariant, string> = {
  dialog: "h-[3.7vh] rounded-input border border-hs-border-soft bg-hs-input",
  filter: "h-[3.3vh] rounded-field border border-hs-border-mid bg-hs-input-alt",
};

/** Figma text field; focus shows an accent border */
export function Input({ variant = "dialog", end, className, inputClassName, ref, ...rest }: InputProps) {
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-[0.6vh] pr-[0.6vh] transition-[border-color] duration-150 focus-within:border-hs-accent-50",
        shells[variant],
        className
      )}
    >
      <input
        ref={ref}
        className={cn(
          "h-full min-w-0 flex-1 bg-transparent pl-[1.1vh] text-hs-caption text-hs-text placeholder:text-hs-text-30",
          inputClassName
        )}
        {...rest}
      />
      {end}
    </div>
  );
}

export interface SearchInputProps extends Omit<InputProps, "end" | "onChange" | "value"> {
  value: string;
  onValueChange: (value: string) => void;
}

/** Filter-bar search field with a magnifier and a clear button */
export function SearchInput({ value, onValueChange, variant = "filter", ...rest }: SearchInputProps) {
  const t = useLang();
  return (
    <Input
      variant={variant}
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
      end={
        value ? (
          <button
            type="button"
            onClick={() => onValueChange("")}
            aria-label={t("UI_CLEAR")}
            className="relative flex size-[2.2vh] cursor-pointer items-center justify-center rounded-input text-hs-text-50 transition-[color,transform,translate,scale,rotate] duration-150 before:absolute before:-inset-[0.3vh] before:content-[''] hover:text-hs-text active:scale-90 focus-visible:[box-shadow:0_0_0_0.2vh_var(--accent-a50)]"
          >
            <XmarkIcon className="size-[1.3vh]" />
          </button>
        ) : (
          <MagnifyingGlassIcon className="mr-[0.4vh] size-[1.5vh] text-hs-text-50" />
        )
      }
      {...rest}
    />
  );
}
