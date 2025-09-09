
'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Task } from '@/types';
import { Header } from '@/components/Header';
import { TaskForm } from '@/components/TaskForm';
import { TaskList } from '@/components/TaskList';
import { TaskListSkeleton } from '@/components/TaskListSkeleton';
import { useToast } from "@/hooks/use-toast";
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function Home() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<AuthSession | null>(null);
  const { toast } = useToast();
  
  const getTasks = useCallback(async (currentSession: AuthSession | null) => {
    if (!currentSession) return;
    try {
      setLoading(true);
      const { data, error, status } = await supabase
        .from('tasks')
        .select('*')
        .order('created_at', { ascending: false });

      if (error && status !== 406) { // 406 is thrown when the table is empty
        throw error;
      }
      if (data) {
        setTasks(data);
      }
    } catch (error) {
       console.error("Failed to fetch tasks from Supabase", error);
       toast({
        title: "Error",
        description: "Could not load your tasks.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (session) {
        await getTasks(session);
      } else {
        setLoading(false);
      }
    };

    getSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setSession(session);
        if (_event === 'SIGNED_IN') {
           await getTasks(session);
        }
        if (_event === 'SIGNED_OUT') {
           setTasks([]);
        }
      }
    );

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, [getTasks]);

  const handleAddTask = async (title: string, description?: string) => {
    if (!session) {
      toast({ title: "Not authenticated", description: "You must be logged in to add a task.", variant: "destructive" });
      return;
    }
    try {
      const { data, error } = await supabase
        .from('tasks')
        .insert([{ title, description, completed: false, user_id: session.user.id }])
        .select();

       if (error) {
        throw error;
      }
      if(data) {
         setTasks((prevTasks) => [data[0], ...prevTasks]);
         toast({
          title: "Task Added",
          description: `"${title}" has been added to your list.`,
        });
      }
    } catch (error) {
      console.error("Failed to add task to Supabase", error);
      toast({
        title: "Error",
        description: (error as Error).message || "Could not add your task.",
        variant: "destructive",
      });
    }
  };

  const handleToggleTask = async (id: string) => {
    const taskToToggle = tasks.find(t => t.id === id);
    if (!taskToToggle) return;

    try {
      const { data, error } = await supabase
        .from('tasks')
        .update({ completed: !taskToToggle.completed })
        .eq('id', id)
        .select();

      if (error) {
        throw error;
      }
      if(data) {
        setTasks((prevTasks) =>
          prevTasks.map((task) =>
            task.id === id ? { ...task, completed: !task.completed } : task
          )
        );
         toast({
            title: `Task ${!taskToToggle.completed ? 'Completed' : 'Marked To-Do'}`,
            description: `"${taskToToggle.title}" has been updated.`,
        });
      }
    } catch (error) {
       console.error("Failed to toggle task in Supabase", error);
        toast({
          title: "Error",
          description: "Could not update your task.",
          variant: "destructive",
        });
    }
  };

  const handleDeleteTask = async (id: string) => {
    const taskToDelete = tasks.find(t => t.id === id);
    if (!taskToDelete) return;

    try {
       const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', id);

      if (error) {
        throw error;
      }
      setTasks((prevTasks) => prevTasks.filter((task) => task.id !== id));
      toast({
        title: "Task Deleted",
        description: `"${taskToDelete.title}" has been removed.`,
      });
    } catch (error) {
      console.error("Failed to delete task from Supabase", error);
      toast({
        title: "Error",
        description: "Could not delete your task.",
        variant: "destructive",
      });
    }
  };
  
  if (loading) {
    return (
      <main className="container mx-auto max-w-3xl p-4 sm:p-8">
        <Header session={session} />
        <div className="mt-8 space-y-8">
          <TaskListSkeleton />
        </div>
      </main>
    );
  }

  return (
    <main className="container mx-auto max-w-3xl p-4 sm:p-8">
       <Header session={session} />
      <div className="mt-8 space-y-8">
        {!session ? (
          <div className="text-center">
            <h2 className="text-2xl font-semibold">Welcome to TaskScribe</h2>
            <p className="mt-2 text-muted-foreground">Please sign in to manage your tasks.</p>
            <Button asChild className="mt-4">
              <Link href="/login">Sign In</Link>
            </Button>
          </div>
        ) : (
          <>
            <TaskForm onAddTask={handleAddTask} />
            <TaskList tasks={tasks} onToggle={handleToggleTask} onDelete={handleDeleteTask} />
          </>
        )}
      </div>
    </main>
  );
}
