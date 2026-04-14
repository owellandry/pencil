interface PropertyInputProps {
  label: string
  value: string
}

export function PropertyInput({ label, value }: PropertyInputProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-brand-mid w-3 font-medium">{label}</span>
      <input 
        type="text" 
        defaultValue={value}
        className="w-full bg-brand-subtle/50 border border-brand-mid/30 rounded-md px-2 py-1 text-sm focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange transition-all"
      />
    </div>
  )
}
