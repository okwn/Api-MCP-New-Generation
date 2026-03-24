import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { logger } from '../core/logger.js';

const documentationContent: Record<string, string> = {
  'api://docs/getting-started': `
# Getting Started with API MCP

This MCP server provides tools for:
- Testing API endpoints
- Managing API project configurations
- Connecting to external services
- Mapping data between integrations

## Quick Start

1. Test an endpoint: use test_endpoint with URL and method
2. Create a project: use create_project_config with your API details
3. Connect external services: use connect_external_service

## Available Tools

- test_endpoint: Test a single API endpoint
- test_batch_endpoints: Test multiple endpoints
- create_project_config: Define a new API project
- generate_template_project: Create from template
- connect_external_service: Register external API
- create_integration_mapping: Define data transformations
`,
  'api://docs/api-testing': `
# API Testing Guide

## test_endpoint

Tests a single API endpoint and returns:
- HTTP status code
- Response body
- Response headers
- Request duration

## test_batch_endpoints

Sequentially tests multiple endpoints. Useful for:
- End-to-end workflow testing
- Health check runs
- Smoke testing after deployment
`,
  'api://docs/project-configuration': `
# Project Configuration

Each project includes:
- name: Unique identifier
- baseUrl: API base URL
- apiPrefix: URL prefix (e.g., /api/v1)
- endpoints: Array of endpoint definitions
- auth: Authentication configuration

## Authentication Types

- none: No authentication
- bearer: Bearer token
- basic: Username/password
- api-key: Custom header API key
`,
  'api://docs/integration-mapping': `
# Integration Mapping

Maps fields between source and target APIs.

## Mapping Structure

- sourcePath: JSON path in source data (e.g., data.user.id)
- targetPath: JSON path in target format
- transform: Optional transformation function

## Example

Source: { "user": { "id": "123" } }
Mapping: { "sourcePath": "user.id", "targetPath": "externalId" }
Result: { "externalId": "123" }
`,
};

export function registerDocumentationResources(server: Server): void {
  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return {
      resources: Object.keys(documentationContent).map((uri) => ({
        uri,
        name: uri.split('/').pop() || uri,
        description: documentationContent[uri].substring(0, 100) + '...',
        mimeType: 'text/markdown',
      })),
    };
  });

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    const uri = request.params.uri;

    if (documentationContent[uri]) {
      return {
        contents: [
          {
            uri,
            mimeType: 'text/markdown',
            text: documentationContent[uri],
          },
        ],
      };
    }

    return {
      contents: [],
    };
  });

  logger.info('Documentation resources registered');
}
