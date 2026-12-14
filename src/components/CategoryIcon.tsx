import { CalendarDays, CheckSquare, FolderKanban, Layers, Palette } from 'lucide-react';
import type { ProjectCategory } from '../types/project';

interface CategoryIconProps {
  category: ProjectCategory;
  className?: string;
}

export function CategoryIcon({ category, className = 'w-4 h-4' }: CategoryIconProps) {
  switch (category) {
    case 'Event':
      return <CalendarDays className={className} aria-hidden="true" />;
    case 'Creative':
      return <Palette className={className} aria-hidden="true" />;
    case 'Project':
      return <FolderKanban className={className} aria-hidden="true" />;
    case 'Task':
      return <CheckSquare className={className} aria-hidden="true" />;
    case 'Other':
      return <Layers className={className} aria-hidden="true" />;
  }
}
