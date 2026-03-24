import { ExternalAdapter } from '../types.js';

export const dockerAdapter: ExternalAdapter = {
  id: 'docker',
  name: 'Docker',
  category: 'infrastructure',
  compatibility: 'local-only',

  serviceInfo: {
    name: 'Docker',
    description: 'Docker is a platform for developing, shipping, and running applications in containers - lightweight, portable units that include everything needed to run software.',
    useCases: [
      'Containerizing applications',
      'Local development environments',
      'CI/CD pipeline integration',
      'Microservices deployment',
      'Database containers',
      'Full-stack local development',
    ],
    whenToPrefer: [
      'Need consistent development environments',
      'Running databases and services locally',
      'Microservices architecture',
      'CI/CD automation',
      'Want reproducible builds',
    ],
    website: 'https://www.docker.com/',
    documentationUrl: 'https://docs.docker.com/',
  },

  envVars: [
    {
      name: 'DOCKER_HOST',
      description: 'Docker daemon host (default: unix:///var/run/docker.sock)',
      required: false,
      defaultValue: 'unix:///var/run/docker.sock',
      example: 'tcp://localhost:2375',
    },
    {
      name: 'DOCKER_REGISTRY',
      description: 'Default Docker registry for pushing/pulling images',
      required: false,
      defaultValue: 'docker.io',
      example: 'registry.example.com',
    },
    {
      name: 'COMPOSE_PROJECT_NAME',
      description: 'Project name for Docker Compose',
      required: false,
      example: 'myapp',
    },
  ],

  setupSteps: [
    {
      order: 1,
      title: 'Install Docker',
      description: 'Install Docker Desktop (macOS/Windows) or Docker Engine (Linux)',
      command: 'brew install --cask docker # macOS',
      estimatedTime: '15 minutes',
    },
    {
      order: 2,
      title: 'Start Docker',
      description: 'Start Docker Desktop or Docker daemon',
      command: 'brew services start docker # macOS',
      estimatedTime: '2 minutes',
    },
    {
      order: 3,
      title: 'Verify Installation',
      description: 'Run Docker version to verify installation',
      command: 'docker --version',
      estimatedTime: '1 minute',
    },
    {
      order: 4,
      title: 'Create Dockerfile',
      description: 'Add Dockerfile to your project',
      estimatedTime: '10 minutes',
    },
    {
      order: 5,
      title: 'Create Docker Compose',
      description: 'Create docker-compose.yml for multi-container setup',
      estimatedTime: '15 minutes',
    },
  ],

  setupNotes: [
    'Docker Desktop includes Docker Compose v2',
    'Enable Kubernetes in Docker Desktop for local K8s testing',
    'Use .dockerignore to exclude unnecessary files',
    'Consider using multi-stage builds for smaller images',
  ],

  testStrategy: {
    unitTests: [
      'Dockerfile syntax validation',
      'docker-compose.yml validation',
      'Environment variable parsing',
    ],
    integrationTests: [
      'Container builds successfully',
      'Docker Compose starts all services',
      'Ports are correctly mapped',
      'Volumes are correctly mounted',
    ],
    mockStrategy: 'Test Dockerfile builds separately; mock Docker in unit tests',
    fixtures: ['Dockerfile.test', 'docker-compose.test.yml'],
  },

  verification: [
    {
      type: 'smoke-test',
      description: 'Verify Docker is running',
      command: 'docker ps',
    },
    {
      type: 'connection-test',
      description: 'Verify Docker version',
      command: 'docker --version && docker compose version',
    },
  ],

  failureModes: [
    {
      symptom: 'Cannot connect to Docker daemon',
      cause: 'Docker not running or permission issues',
      solution: 'Ensure Docker Desktop is running; check DOCKER_HOST',
      severity: 'critical',
    },
    {
      symptom: 'Port already in use',
      cause: 'Another service using the port',
      solution: 'Change port mapping in docker-compose or stop conflicting service',
      severity: 'high',
    },
    {
      symptom: 'Container exits immediately',
      cause: 'Application error or missing env vars',
      solution: 'Check logs with docker logs; verify environment variables',
      severity: 'high',
    },
    {
      symptom: 'Volume permission denied',
      cause: 'File permissions issue on mounted volume',
      solution: 'Check host file permissions; use named volumes instead',
      severity: 'medium',
    },
  ],

  localCaveats: {
    limitations: [
      'Requires Docker Desktop (resource intensive)',
      'Cannot run Docker-in-Docker without special setup',
      'File watching can be slow with volume mounts',
    ],
    requiredServices: ['Docker Desktop or Docker Engine'],
    dockerComposeExample: `# This IS the docker-compose example
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=postgres://user:pass@db:5432/myapp
    depends_on:
      - db
  db:
    image: postgres:15
    volumes:
      - postgres_data:/var/lib/postgresql/data

volumes:
  postgres_data:`,
    emulationOptions: ['Podman (Docker-compatible)', 'Rancher Desktop'],
  },

  productionCaveats: {
    requirements: [
      'Use multi-stage builds for smaller images',
      'Set resource limits (memory, CPU)',
      'Use specific image tags, not latest',
      'Implement health checks',
    ],
    monitoring: [
      'Monitor container resource usage',
      'Track container restarts',
      'Log aggregation setup',
    ],
    scalingConsiderations: [
      'Consider Kubernetes for orchestration',
      'Use container registries for image management',
      'Implement rolling updates for zero downtime',
    ],
    securityConsiderations: [
      'Never run containers as root',
      'Use minimal base images (alpine)',
      'Scan images for vulnerabilities',
      'Do not expose Docker socket',
      'Use secrets management, not env vars',
    ],
  },

  integrationTemplate: {
    packageName: 'dockerode',
    imports: [
      "import Docker from 'dockerode';",
    ],
    clientSetup: `import Docker from 'dockerode';

export const docker = new Docker({
  socketPath: process.env.DOCKER_HOST || '/var/run/docker.sock',
});

// Helper to build image
export async function buildImage(tag: string, context: string): Promise<Docker.ImageInfo> {
  return docker.buildImage(context, {
    t: tag,
    dockerfile: 'Dockerfile',
  });
}

// Helper to run container
export async function runContainer(
  image: string,
  options: {
    name?: string;
    port?: number;
    env?: Record<string, string>;
    waitForPort?: number;
  }
) {
  const container = await docker.createContainer({
    name: options.name,
    Image: image,
    Env: Object.entries(options.env || {}).map(([k, v]) => \`\${k}=\${v}\`),
    HostConfig: {
      PortBindings: options.port ? { '3000/tcp': [{ HostPort: String(options.port) }] } : {},
    },
  });

  await container.start();

  if (options.waitForPort) {
    // Wait for port to be ready
    await waitForPort(options.waitForPort);
  }

  return container;
}`,
    basicUsage: `# Dockerfile example
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["node", "dist/server.js"]

# docker-compose.yml
version: '3.8'
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=\${DATABASE_URL}
    depends_on:
      - db
      - redis
  db:
    image: postgres:15
    volumes:
      - postgres_data:/var/lib/postgresql/data
    environment:
      POSTGRES_PASSWORD: \${DB_PASSWORD}
  redis:
    image: redis:7-alpine

volumes:
  postgres_data:`,
    envExample: `# Docker Configuration
DOCKER_HOST=unix:///var/run/docker.sock
DOCKER_REGISTRY=docker.io
COMPOSE_PROJECT_NAME=myapp`,
  },
};

export default dockerAdapter;
