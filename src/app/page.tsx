'use client';

import { useState, useEffect } from 'react';
import type { Task } from '@/types';
import { Header } from '@/components/Header';
import { TaskForm } from '@/components/TaskForm';
import { TaskList } from '@/components/TaskList';
import { TaskListSkeleton } from '@/components/TaskListSkeleton';
import { useToast } from "@/hooks/use-toast";

export default function Home() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    try {
      const storedTasks = localStorage.getItem('tasks');
      if (storedTasks) {
        setTasks(JSON.parse(storedTasks));
      }
    } catch (error) {
      console.error("Failed to parse tasks from localStorage", error);
       toast({
        title: "Error",
        description: "Could not load your tasks.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!loading) {
      try {
        localStorage.setItem('tasks', JSON.stringify(tasks));
      } catch (error) {
        console.error("Failed to save tasks to localStorage", error);
        toast({
          title: "Error",
          description: "Could not save your tasks.",
          variant: "destructive",
        });
      }
    }
  }, [tasks, loading, toast]);

  const handleAddTask = (title: string, description?: string) => {
    const newTask: Task = {
      id: crypto.randomUUID(),
      title,
      description,
      completed: false,
    };
    setTasks((prevTasks) => [newTask, ...prevTasks]);
    toast({
      title: "Task Added",
      description: `"${title}" has been added to your list.`,
    });
  };

  const handleToggleTask = (id: string) => {
    const taskToToggle = tasks.find(t => t.id === id);
    setTasks((prevTasks) =>
      prevTasks.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task
      )
    );
     if(taskToToggle) {
        toast({
            title: `Task ${!taskToToggle.completed ? 'Completed' : 'Marked To-Do'}`,
            description: `"${taskToToggle.title}" has been updated.`,
        });
    }
  };

  const handleDeleteTask = (id: string) => {
    const taskToDelete = tasks.find(t => t.id === id);
    setTasks((prevTasks) => prevTasks.filter((task) => task.id !== id));
    if (taskToDelete) {
      toast({
        title: "Task Deleted",
        description: `"${taskToDelete.title}" has been removed.`,
      });
    }
  };
  
  return (
    <main className="container mx-auto max-w-3xl p-4 sm:p-8">
      <Header />
      <div className="mt-8 space-y-8">
        <TaskForm onAddTask={handleAddTask} />
        {loading ? (
          <TaskListSkeleton />
        ) : (
          <TaskList tasks={tasks} onToggle={handleToggleTask} onDelete={handleDeleteTask} />
        )}
      </div>
    </main>
  );
}
