import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { z } from 'zod';

// Tool Contract Schema
export const ToolContractSchema = z.object({
  name: z.string(),
  description: z.string(),
  inputSchema: z.record(z.unknown()),
});

export type ToolContract = z.infer<typeof ToolContractSchema>;

// Prompt Contract Schema
export const PromptContractSchema = z.object({
  name: z.string(),
  description: z.string(),
  arguments: z.array(z.object({
    name: z.string(),
    description: z.string(),
    required: z.boolean().optional().default(false),
  })).optional(),
});

export type PromptContract = z.infer<typeof PromptContractSchema>;

// Resource Contract Schema
export const ResourceContractSchema = z.object({
  uri: z.string(),
  name: z.string(),
  description: z.string(),
  mimeType: z.string().optional(),
});

export type ResourceContract = z.infer<typeof ResourceContractSchema>;

// Resource Template Contract Schema
export const ResourceTemplateContractSchema = z.object({
  uriTemplate: z.string(),
  name: z.string(),
  description: z.string(),
  mimeType: z.string().optional(),
});

export type ResourceTemplateContract = z.infer<typeof ResourceTemplateContractSchema>;

// Registry Interfaces
export interface ToolRegistrar {
  register(server: Server): void;
  getContract(): ToolContract[];
}

export interface PromptRegistrar {
  register(server: Server): void;
  getContract(): PromptContract[];
}

export interface ResourceRegistrar {
  register(server: Server): void;
  getContract(): ResourceContract[];
  registerTemplates?(server: Server): void;
  getTemplateContract?(): ResourceTemplateContract[];
}

// Registry Manager
export class RegistryManager {
  private toolRegistrars: ToolRegistrar[] = [];
  private promptRegistrars: PromptRegistrar[] = [];
  private resourceRegistrars: ResourceRegistrar[] = [];
  private registeredContracts = {
    tools: new Map<string, ToolContract>(),
    prompts: new Map<string, PromptContract>(),
    resources: new Map<string, ResourceContract>(),
    resourceTemplates: new Map<string, ResourceTemplateContract>(),
  };

  registerToolRegistrar(registrar: ToolRegistrar): void {
    this.toolRegistrars.push(registrar);
  }

  registerPromptRegistrar(registrar: PromptRegistrar): void {
    this.promptRegistrars.push(registrar);
  }

  registerResourceRegistrar(registrar: ResourceRegistrar): void {
    this.resourceRegistrars.push(registrar);
  }

  registerAll(server: Server): void {
    // Register all tool registrars
    for (const registrar of this.toolRegistrars) {
      registrar.register(server);
      const contracts = registrar.getContract();
      for (const contract of contracts) {
        this.registeredContracts.tools.set(contract.name, contract);
      }
    }

    // Register all prompt registrars
    for (const registrar of this.promptRegistrars) {
      registrar.register(server);
      const contracts = registrar.getContract();
      for (const contract of contracts) {
        this.registeredContracts.prompts.set(contract.name, contract);
      }
    }

    // Register all resource registrars
    for (const registrar of this.resourceRegistrars) {
      registrar.register(server);
      const contracts = registrar.getContract();
      for (const contract of contracts) {
        this.registeredContracts.resources.set(contract.uri, contract);
      }

      // Register templates if supported
      if (registrar.registerTemplates && registrar.getTemplateContract) {
        registrar.registerTemplates(server);
        const templates = registrar.getTemplateContract();
        for (const template of templates) {
          this.registeredContracts.resourceTemplates.set(template.uriTemplate, template);
        }
      }
    }
  }

  getDiagnostics(): {
    tools: ToolContract[];
    prompts: PromptContract[];
    resources: ResourceContract[];
    resourceTemplates: ResourceTemplateContract[];
  } {
    return {
      tools: Array.from(this.registeredContracts.tools.values()),
      prompts: Array.from(this.registeredContracts.prompts.values()),
      resources: Array.from(this.registeredContracts.resources.values()),
      resourceTemplates: Array.from(this.registeredContracts.resourceTemplates.values()),
    };
  }

  getToolContracts(): ToolContract[] {
    return Array.from(this.registeredContracts.tools.values());
  }

  getPromptContracts(): PromptContract[] {
    return Array.from(this.registeredContracts.prompts.values());
  }

  getResourceContracts(): ResourceContract[] {
    return Array.from(this.registeredContracts.resources.values());
  }

  getResourceTemplateContracts(): ResourceTemplateContract[] {
    return Array.from(this.registeredContracts.resourceTemplates.values());
  }
}

// Singleton registry manager
export const registryManager = new RegistryManager();
