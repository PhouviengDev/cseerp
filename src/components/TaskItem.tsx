'use client';

import type { Task } from '@/types';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';

interface TaskItemProps {
  task: Task;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

export function TaskItem({ task, onToggle, onDelete }: TaskItemProps) {
  const [isFadingOut, setIsFadingOut] = useState(false);

  const handleDelete = () => {
    setIsFadingOut(true);
    setTimeout(() => {
      onDelete(task.id);
    }, 300);
  };

  return (
    <div
      className={cn(
        'transition-all duration-300 ease-in-out',
        isFadingOut ? 'opacity-0 scale-90' : 'opacity-100 scale-100'
      )}
    >
      <Card
        className={cn(
          'transition-all duration-300',
          task.completed ? 'bg-card/50 border-dashed' : 'bg-card'
        )}
      >
        <CardContent className="p-4 flex items-start gap-4">
          <Checkbox
            id={`task-${task.id}`}
            checked={task.completed}
            onCheckedChange={() => onToggle(task.id)}
            className="mt-1"
            aria-label={`Mark task "${task.title}" as ${
              task.completed ? 'incomplete' : 'complete'
            }`}
          />
          <div className="flex-grow grid gap-1">
            <label
              htmlFor={`task-${task.id}`}
              className={cn(
                'font-medium text-base cursor-pointer transition-colors',
                task.completed && 'line-through text-muted-foreground'
              )}
            >
              {task.title}
            </label>
            {task.description && (
              <p
                className={cn(
                  'text-sm text-muted-foreground transition-colors',
                  task.completed && 'line-through'
                )}
              >
                {task.description}
              </p>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleDelete}
            aria-label={`Delete task "${task.title}"`}
            className="text-muted-foreground hover:text-destructive h-8 w-8 shrink-0"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
