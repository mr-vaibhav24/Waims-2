import crypto from 'node:crypto';
import type {
  AuthorProject,
  CreateProjectInput,
  UpdateProjectInput,
} from '@waims/types';

export class ProjectError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'ProjectError';
    this.code = code;
    this.status = status;
  }
}

export class AuthorProjectStore {
  private projects = new Map<string, AuthorProject>();

  public createProject(ownerId: string, input: CreateProjectInput): AuthorProject {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    const project: AuthorProject = {
      id,
      ownerId,
      title: input.title.trim(),
      description: input.description?.trim(),
      theme: input.theme?.trim(),
      language: input.language || 'en',
      targetWordCount: input.targetWordCount,
      currentWordCount: 0,
      chapterCount: 0,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    this.projects.set(id, project);
    return project;
  }

  public getProjectForOwner(id: string, ownerId: string): AuthorProject | null {
    const project = this.projects.get(id);
    if (!project || project.deletedAt !== null) return null;
    // OWASP A01: Author isolation, deny by default
    if (project.ownerId !== ownerId) return null;
    return project;
  }

  public listProjectsForOwner(ownerId: string): AuthorProject[] {
    return Array.from(this.projects.values())
      .filter((p) => p.ownerId === ownerId && p.deletedAt === null)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public updateProjectForOwner(
    id: string,
    ownerId: string,
    input: UpdateProjectInput
  ): AuthorProject {
    const project = this.getProjectForOwner(id, ownerId);
    if (!project) {
      throw new ProjectError('NOT_FOUND', 'Project not found', 404);
    }

    if (input.title !== undefined) project.title = input.title.trim();
    if (input.description !== undefined) project.description = input.description.trim();
    if (input.theme !== undefined) project.theme = input.theme.trim();
    if (input.language !== undefined) project.language = input.language.trim();
    if (input.status !== undefined) project.status = input.status;
    if (input.targetWordCount !== undefined) project.targetWordCount = input.targetWordCount;

    project.updatedAt = new Date().toISOString();
    this.projects.set(id, project);
    return project;
  }

  public deleteProjectForOwner(id: string, ownerId: string): boolean {
    const project = this.getProjectForOwner(id, ownerId);
    if (!project) {
      throw new ProjectError('NOT_FOUND', 'Project not found', 404);
    }

    project.deletedAt = new Date().toISOString();
    project.updatedAt = project.deletedAt;
    this.projects.set(id, project);
    return true;
  }

  public updateProjectStats(
    id: string,
    ownerId: string,
    stats: { wordCount?: number; chapterCount?: number }
  ): AuthorProject {
    const project = this.getProjectForOwner(id, ownerId);
    if (!project) {
      throw new ProjectError('NOT_FOUND', 'Project not found', 404);
    }

    if (stats.wordCount !== undefined) project.currentWordCount = stats.wordCount;
    if (stats.chapterCount !== undefined) project.chapterCount = stats.chapterCount;
    project.updatedAt = new Date().toISOString();
    this.projects.set(id, project);
    return project;
  }

  public clear(): void {
    this.projects.clear();
  }
}

export const defaultAuthorProjectStore = new AuthorProjectStore();
