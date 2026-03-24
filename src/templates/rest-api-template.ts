import { ProjectConfig } from '../core/types.js';

export interface Template {
  id: string;
  name: string;
  description: string;
  generate: (config: Partial<ProjectConfig>) => ProjectConfig;
}

export const restApiTemplate: Template = {
  id: 'rest-api',
  name: 'REST API Project',
  description: 'Template for REST API integration with standard CRUD operations',
  generate: (config) => ({
    name: config.name || 'My REST API',
    baseUrl: config.baseUrl || 'http://localhost:3000/api',
    apiPrefix: config.apiPrefix || '/api',
    auth: config.auth || { type: 'none' },
    endpoints: config.endpoints || [
      {
        id: 'list',
        name: 'List Resources',
        url: '{{baseUrl}}/{{apiPrefix}}/resources',
        method: 'GET',
        description: 'Retrieve a list of resources',
      },
      {
        id: 'get',
        name: 'Get Resource',
        url: '{{baseUrl}}/{{apiPrefix}}/resources/:id',
        method: 'GET',
        description: 'Retrieve a single resource by ID',
      },
      {
        id: 'create',
        name: 'Create Resource',
        url: '{{baseUrl}}/{{apiPrefix}}/resources',
        method: 'POST',
        description: 'Create a new resource',
      },
      {
        id: 'update',
        name: 'Update Resource',
        url: '{{baseUrl}}/{{apiPrefix}}/resources/:id',
        method: 'PUT',
        description: 'Update an existing resource',
      },
      {
        id: 'delete',
        name: 'Delete Resource',
        url: '{{baseUrl}}/{{apiPrefix}}/resources/:id',
        method: 'DELETE',
        description: 'Delete a resource',
      },
    ],
  }),
};
