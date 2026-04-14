export interface DesignNode {
  id?: string
  name?: string
  type: 'container' | 'text' | 'button' | 'image' | 'icon'
  className?: string
  content?: string
  src?: string // For images
  iconName?: string // For icons (e.g. lucide-react names)
  children?: DesignNode[]
}
