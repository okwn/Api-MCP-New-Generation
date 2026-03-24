import * as fs from 'fs';
import * as path from 'path';
import { logger } from './logger.js';
import { successResult, StructuredResult } from './results.js';

export interface DetectedProject {
  type: 'node' | 'express' | 'fastify' | 'nextjs' | 'frontend' | 'api-ready';
  confidence: number;
  indicators: string[];
  packageJson?: Record<string, unknown>;
  hasTypeScript: boolean;
  hasESLint: boolean;
  hasTests: boolean;
  frameworks: string[];
  buildTool?: 'webpack' | 'vite' | 'rollup' | 'esbuild' | 'tsc';
  packageManager?: 'npm' | 'pnpm' | 'yarn';
  scripts: Record<string, string>;
  entryPoints: string[];
}

export interface ProjectDetectionResult extends StructuredResult {
  data: {
    project: DetectedProject;
    workspace: string;
    analyzedFiles: string[];
    recommendations: string[];
  };
}

const FRAMEWORK_PATTERNS = {
  express: ['express', 'body-parser', 'cors'],
  fastify: ['fastify'],
  nextjs: ['next', 'react', 'react-dom'],
  node: ['node'],
};

const BUILD_TOOL_PATTERNS = {
  vite: ['vite', 'vite.config'],
  webpack: ['webpack', 'webpack.config'],
  rollup: ['rollup', 'rollup.config'],
  esbuild: ['esbuild'],
  tsc: ['typescript', 'tsconfig.json'],
};

export class ProjectDetector {
  async detect(workspacePath: string): Promise<ProjectDetectionResult> {
    const startTime = Date.now();
    const actions: StructuredResult['actions'] = [];
    const analyzedFiles: string[] = [];
    const indicators: string[] = [];

    logger.info('Starting project detection', { workspace: workspacePath });

    actions.push({
      type: 'scan',
      description: `Scanning workspace: ${workspacePath}`,
      timestamp: new Date().toISOString(),
    });

    // Check if directory exists
    if (!fs.existsSync(workspacePath)) {
      return {
        ...errorResult(`Workspace does not exist: ${workspacePath}`),
        data: {
          workspace: workspacePath,
          analyzedFiles: [],
          recommendations: ['Create the workspace directory and initialize a project'],
        },
      };
    }

    // Read package.json if exists
    let packageJson: Record<string, unknown> | undefined;
    const packageJsonPath = path.join(workspacePath, 'package.json');

    if (fs.existsSync(packageJsonPath)) {
      try {
        const content = fs.readFileSync(packageJsonPath, 'utf-8');
        packageJson = JSON.parse(content);
        analyzedFiles.push('package.json');
        actions.push({
          type: 'read',
          description: 'Analyzed package.json',
          timestamp: new Date().toISOString(),
        });
        indicators.push('Found package.json');
      } catch (error) {
        logger.warn('Failed to parse package.json', { error });
      }
    }

    const project = this.analyzeProjectStructure(workspacePath, packageJson, analyzedFiles, actions);

    // Check for specific frameworks
    this.detectFrameworks(workspacePath, project, indicators);

    // Check build tools
    this.detectBuildTools(workspacePath, project, indicators);

    // Detect entry points
    this.detectEntryPoints(workspacePath, project, analyzedFiles);

    // Detect package manager
    this.detectPackageManager(workspacePath, project, indicators);

    const duration = Date.now() - startTime;
    actions.push({
      type: 'analysis',
      description: `Project detection completed in ${duration}ms`,
      timestamp: new Date().toISOString(),
    });

    logger.info('Project detection completed', { workspace: workspacePath, projectType: project.type });

    const recommendations = this.generateRecommendations(project);

    return {
      ...successResult(
        {
          project,
          workspace: workspacePath,
          analyzedFiles,
          recommendations,
        },
        {
          message: `Detected ${project.type} project with ${project.confidence}% confidence`,
          actions,
          nextSteps: recommendations.map(r => ({ action: r, reason: 'Based on detected project type' })),
        }
      ),
    };
  }

  private analyzeProjectStructure(
    workspacePath: string,
    packageJson: Record<string, unknown> | undefined,
    analyzedFiles: string[],
    actions: StructuredResult['actions']
  ): DetectedProject {
    const hasTypeScript = fs.existsSync(path.join(workspacePath, 'tsconfig.json'));
    if (hasTypeScript) {
      analyzedFiles.push('tsconfig.json');
    }

    const hasESLint = fs.existsSync(path.join(workspacePath, '.eslintrc')) ||
                      fs.existsSync(path.join(workspacePath, 'eslint.config.js')) ||
                      fs.existsSync(path.join(workspacePath, '.eslintrc.json'));
    if (hasESLint) {
      analyzedFiles.push('.eslintrc*');
    }

    const hasTests = fs.existsSync(path.join(workspacePath, 'tests')) ||
                     fs.existsSync(path.join(workspacePath, '__tests__')) ||
                     fs.existsSync(path.join(workspacePath, '*.test.ts')) ||
                     fs.existsSync(path.join(workspacePath, '*.spec.ts'));
    if (hasTests) {
      analyzedFiles.push('tests/');
    }

    const scripts = (packageJson?.scripts as Record<string, string>) || {};
    const dependencies = (packageJson?.dependencies as Record<string, string>) || {};
    const devDependencies = (packageJson?.devDependencies as Record<string, string>) || {};
    const allDeps = { ...dependencies, ...devDependencies };

    const frameworks: string[] = [];
    let projectType: DetectedProject['type'] = 'node';
    let confidence = 50;

    // Determine project type based on dependencies
    if (allDeps.next) {
      projectType = 'nextjs';
      confidence = 90;
      frameworks.push('nextjs');
    } else if (allDeps.fastify) {
      projectType = 'fastify';
      confidence = 85;
      frameworks.push('fastify');
    } else if (allDeps.express) {
      projectType = 'express';
      confidence = 85;
      frameworks.push('express');
    } else if (allDeps.react || allDeps.vue || allDeps.angular || allDeps.svelte) {
      projectType = 'frontend';
      confidence = 70;
      if (allDeps.react) frameworks.push('react');
      if (allDeps.vue) frameworks.push('vue');
      if (allDeps.angular) frameworks.push('angular');
      if (allDeps.svelte) frameworks.push('svelte');
    } else if (Object.keys(allDeps).some(dep => ['koa', 'hapi', 'restify'].includes(dep))) {
      projectType = 'api-ready';
      confidence = 75;
    }

    // Check for API patterns in source files
    if (this.hasApiPatterns(workspacePath)) {
      projectType = projectType === 'node' ? 'api-ready' : projectType;
      confidence = Math.max(confidence, 70);
    }

    return {
      type: projectType,
      confidence,
      indicators: [],
      packageJson,
      hasTypeScript,
      hasESLint,
      hasTests,
      frameworks,
      buildTool: undefined,
      packageManager: undefined,
      scripts,
      entryPoints: [],
    };
  }

  private hasApiPatterns(workspacePath: string): boolean {
    const apiPatterns = ['/routes/', '/api/', '/controllers/', '/endpoints/'];
    const srcPath = path.join(workspacePath, 'src');

    if (!fs.existsSync(srcPath)) return false;

    try {
      const files = this.walkDir(srcPath);
      return files.some(file => {
        const content = fs.readFileSync(file, 'utf-8');
        return apiPatterns.some(pattern => file.includes(pattern)) ||
               content.includes('app.listen') ||
               content.includes('http.createServer');
      });
    } catch {
      return false;
    }
  }

  private detectFrameworks(
    workspacePath: string,
    project: DetectedProject,
    indicators: string[]
  ): void {
    const packageJson = project.packageJson;
    if (!packageJson) return;

    const deps = {
      ...(packageJson.dependencies as Record<string, string> || {}),
      ...(packageJson.devDependencies as Record<string, string> || {}),
    };

    for (const [framework, patterns] of Object.entries(FRAMEWORK_PATTERNS)) {
      const hasPattern = patterns.some(p => Object.keys(deps).includes(p));
      if (hasPattern && !project.frameworks.includes(framework)) {
        project.frameworks.push(framework);
        indicators.push(`Detected ${framework}`);
      }
    }
  }

  private detectBuildTools(
    workspacePath: string,
    project: DetectedProject,
    indicators: string[]
  ): void {
    for (const [tool, patterns] of Object.entries(BUILD_TOOL_PATTERNS)) {
      const hasPattern = patterns.some(p => fs.existsSync(path.join(workspacePath, p)));
      if (hasPattern) {
        project.buildTool = tool as DetectedProject['buildTool'];
        indicators.push(`Detected build tool: ${tool}`);
        break;
      }
    }

    // Check vite.config
    if (fs.existsSync(path.join(workspacePath, 'vite.config.ts')) ||
        fs.existsSync(path.join(workspacePath, 'vite.config.js'))) {
      project.buildTool = 'vite';
      indicators.push('Detected Vite');
    }
  }

  private detectEntryPoints(
    workspacePath: string,
    project: DetectedProject,
    analyzedFiles: string[]
  ): void {
    const entryPatterns = ['src/index.ts', 'src/index.js', 'src/server.ts', 'src/server.js',
                           'index.ts', 'index.js', 'app.ts', 'app.js', 'server.ts', 'server.js'];

    for (const entry of entryPatterns) {
      const fullPath = path.join(workspacePath, entry);
      if (fs.existsSync(fullPath)) {
        project.entryPoints.push(entry);
        analyzedFiles.push(entry);
      }
    }
  }

  private detectPackageManager(
    workspacePath: string,
    project: DetectedProject,
    indicators: string[]
  ): void {
    if (fs.existsSync(path.join(workspacePath, 'pnpm-lock.yaml'))) {
      project.packageManager = 'pnpm';
      indicators.push('Detected pnpm');
    } else if (fs.existsSync(path.join(workspacePath, 'yarn.lock'))) {
      project.packageManager = 'yarn';
      indicators.push('Detected yarn');
    } else if (fs.existsSync(path.join(workspacePath, 'package-lock.json'))) {
      project.packageManager = 'npm';
      indicators.push('Detected npm');
    }
  }

  private generateRecommendations(project: DetectedProject): string[] {
    const recommendations: string[] = [];

    if (!project.hasTypeScript && project.type !== 'frontend') {
      recommendations.push('Add TypeScript for better type safety');
    }

    if (!project.hasESLint) {
      recommendations.push('Add ESLint for code quality');
    }

    if (!project.hasTests) {
      recommendations.push('Add test suite for reliability');
    }

    if (project.type === 'node' && !project.frameworks.includes('express') &&
        !project.frameworks.includes('fastify')) {
      recommendations.push('Consider adding Express or Fastify for API development');
    }

    if (project.type === 'frontend' && !project.buildTool) {
      recommendations.push('Configure a build tool (Vite recommended)');
    }

    return recommendations;
  }

  private walkDir(dir: string, files: string[] = []): string[] {
    if (!fs.existsSync(dir)) return files;

    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
        this.walkDir(fullPath, files);
      } else if (entry.isFile() && /\.(ts|js|tsx|jsx)$/.test(entry.name)) {
        files.push(fullPath);
      }
    }
    return files;
  }
}

export const projectDetector = new ProjectDetector();
