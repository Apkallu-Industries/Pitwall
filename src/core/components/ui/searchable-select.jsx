import * as React from "react"
import { Check, ChevronsUpDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@core/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@core/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@core/components/ui/popover"

/**
 * SearchableSelect
 * A reusable component that provides a searchable dropdown interface.
 * Supports categorization and "Recent" item highlighting.
 */
export function SearchableSelect({ 
  items, // Can be string[] or Record<string, string[]>
  value, 
  onValueChange, 
  placeholder = "Select...", 
  searchPlaceholder = "Search...",
  emptyMessage = "No results found.",
  recentItems = [], // Optional: items to show at the top
  className,
  triggerClassName,
  categoryColorClass = "text-purple-400"
}) {
  const [open, setOpen] = React.useState(false)

  const renderItem = (item, isRecent = false) => {
    const label = typeof item === 'string' ? item : item.label;
    const itemValue = typeof item === 'string' ? item : (item.id || item.value || item.label);
    const Icon = typeof item === 'object' ? item.icon : null;
    const colorClass = typeof item === 'object' ? item.color : "";

    return (
      <CommandItem
        key={isRecent ? `recent-${itemValue}` : itemValue}
        value={label}
        onSelect={() => {
          onValueChange(itemValue)
          setOpen(false)
        }}
        className="text-white data-[selected=true]:!bg-white/10 data-[selected=true]:!text-white flex items-center justify-between cursor-pointer transition-colors"
      >
        <div className="flex items-center gap-2 overflow-hidden w-full">
          <Check
            className={cn(
              "h-4 w-4 shrink-0",
              value === itemValue ? "opacity-100" : "opacity-0"
            )}
          />
          {Icon && <Icon className="w-4 h-4 shrink-0 text-white/60" />}
          <span className={cn("truncate", colorClass)}>{label}</span>
        </div>
        {isRecent && (
          <span className="shrink-0 ml-2 px-1.5 py-0.5 rounded-sm bg-amber-500/20 text-amber-400 text-[10px] font-bold uppercase tracking-wider border border-amber-500/30">
            Recent
          </span>
        )}
      </CommandItem>
    )
  }

  const isCategorized = !Array.isArray(items)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "w-full justify-between bg-white/10 border-white/15 text-white hover:bg-white/10/80 transition-colors",
            triggerClassName,
            className
          )}
        >
          <span className="truncate">
            {(() => {
              if (!value) return placeholder;
              
              // Helper to find label by value/id
              const findLabel = (itemList) => {
                const item = itemList.find(i => 
                  (typeof i === 'string' ? i : (i.id || i.value || i.label)) === value
                );
                return typeof item === 'object' ? item.label : item;
              };

              if (isCategorized) {
                for (const subItems of Object.values(items)) {
                  const label = findLabel(subItems);
                  if (label) return label;
                }
              } else {
                const label = findLabel(items);
                if (label) return label;
              }

              return value;
            })()}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-full p-0 bg-white/5 border-white/10 shadow-2xl z-[100]" align="start">
        <Command 
          className="bg-black text-white"
          filter={(value, search) => {
            const normSearch = search.toLowerCase();
            const normValue = value.toLowerCase();
            
            // 1. High priority: Starts with the search term exactly
            if (normValue.startsWith(normSearch)) return 1;

            // 2. Structural/Vendor Prefixes to skip for "Smart Start" matching (mostly for single-letter convenience)
            const STRUCTURAL_PREFIXES = [
              'the ', 'circuit de la ', 'circuit de ', 'circuit des ', 'circuit du ', 'circuit ', 
              'autodromo nazionale di ', 'autodromo nazionale ', 'autodromo di ', 'autodromo ',
              'automotodrom ', 'autódromo ', 'misano world circuit ', 'daytona international speedway - ',
              'nürburgring nordschleife - '
            ];

            for (const prefix of STRUCTURAL_PREFIXES) {
              if (normValue.startsWith(prefix)) {
                const significant = normValue.slice(prefix.length);
                if (significant.startsWith(normSearch)) return 1;
                break;
              }
            }

            // 3. For 2+ characters, allow matching any significant word inside the main track name
            if (normSearch.length >= 2) {
              const [primaryName] = normValue.split(' - ');
              // Clean punctuation for word isolation
              const cleanPrimary = primaryName.replace(/[()]/g, ' ');
              const words = cleanPrimary.split(/[\s\-]/).filter(w => w.length > 0);
              
              const STOP_WORDS = ['the', 'de', 'la', 'le', 'di', 'of', 'at', 'in', 'and', 'for', 'du', 'des', 'von', 'van', 'der'];
              
              if (words.some(word => !STOP_WORDS.includes(word) && word.startsWith(normSearch))) {
                return 1;
              }
            }
            
            return 0;
          }}
        >
          <CommandInput placeholder={searchPlaceholder} className="text-white border-white/10" />
          <CommandList className="max-h-[400px]">
            <CommandEmpty className="py-6 text-center text-sm text-white/60">
              {emptyMessage}
            </CommandEmpty>
            
            {recentItems.length > 0 && (
              <CommandGroup heading="Recently Used" className="text-amber-400 font-bold">
                {recentItems.map(item => renderItem(item, true))}
              </CommandGroup>
            )}

            {recentItems.length > 0 && <CommandSeparator className="bg-white/10" />}

            {isCategorized ? (
              Object.entries(items).map(([category, subItems], idx) => (
                <React.Fragment key={category}>
                  {idx > 0 && <CommandSeparator className="bg-white/10" />}
                  <CommandGroup heading={category} className={categoryColorClass}>
                    {subItems
                      .filter(item => !recentItems.includes(item))
                      .map(item => renderItem(item))}
                  </CommandGroup>
                </React.Fragment>
              ))
            ) : (
              <CommandGroup>
                {items
                  .filter(item => !recentItems.includes(item))
                  .map(item => renderItem(item))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
