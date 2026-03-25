import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export interface LibvirtDomainInfo {
  name: string;
  uuid: string;
  state: string;
  vcpus: number;
  memoryKb: number;
  cpuTime: number;
}

export interface LibvirtNodeInfo {
  cpuModel: string;
  cpuCores: number;
  memoryKb: number;
  cpuMhz: number;
}

export interface LibvirtDomainStats {
  cpuUsagePercent: number;
  memoryUsedKb: number;
  memoryTotalKb: number;
  networkRxBytes: number;
  networkTxBytes: number;
}

@Injectable()
export class LibvirtService {
  private readonly logger = new Logger(LibvirtService.name);

  constructor(private configService: ConfigService) {}

  /**
   * Execute a virsh command on a target node.
   * For local node: direct virsh call.
   * For remote nodes: virsh -c qemu+ssh://user@host/system
   */
  private async virsh(
    args: string[],
    connectUri?: string,
  ): Promise<string> {
    const uri = connectUri || this.configService.get('LIBVIRT_URI', 'qemu:///system');
    const fullArgs: string[] = ['-c', uri!, ...args];

    this.logger.debug(`virsh ${fullArgs.join(' ')}`);

    try {
      const { stdout } = await execFileAsync('virsh', fullArgs, {
        timeout: 30_000,
      } as any);
      return stdout.toString().trim();
    } catch (error: any) {
      this.logger.error(`virsh command failed: ${error.message}`);
      throw new Error(`libvirt error: ${error.stderr || error.message}`);
    }
  }

  /** Get node hardware info */
  async getNodeInfo(connectUri?: string): Promise<LibvirtNodeInfo> {
    const output = await this.virsh(['nodeinfo'], connectUri);
    const lines = output.split('\n');
    const info: Record<string, string> = {};
    for (const line of lines) {
      const [key, ...valueParts] = line.split(':');
      if (key && valueParts.length > 0) {
        info[key.trim()] = valueParts.join(':').trim();
      }
    }
    return {
      cpuModel: info['CPU model(s)'] || info['CPU model'] || 'unknown',
      cpuCores: parseInt(info['CPU(s)'] || '0', 10),
      memoryKb: parseInt(info['Memory size']?.replace(/\D/g, '') || '0', 10),
      cpuMhz: parseInt(info['CPU frequency']?.replace(/\D/g, '') || '0', 10),
    };
  }

  /** List all domains (VMs) */
  async listDomains(connectUri?: string): Promise<LibvirtDomainInfo[]> {
    const output = await this.virsh(['list', '--all', '--title'], connectUri);
    const lines = output.split('\n').slice(2).filter((l) => l.trim());
    const domains: LibvirtDomainInfo[] = [];

    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      if (parts.length >= 2) {
        const name = parts[1];
        try {
          const info = await this.getDomainInfo(name, connectUri);
          domains.push(info);
        } catch {
          domains.push({
            name,
            uuid: '',
            state: parts.slice(2).join(' ') || 'unknown',
            vcpus: 0,
            memoryKb: 0,
            cpuTime: 0,
          });
        }
      }
    }
    return domains;
  }

  /** Get domain info */
  async getDomainInfo(
    domainName: string,
    connectUri?: string,
  ): Promise<LibvirtDomainInfo> {
    const output = await this.virsh(['dominfo', domainName], connectUri);
    const info: Record<string, string> = {};
    for (const line of output.split('\n')) {
      const [key, ...valueParts] = line.split(':');
      if (key && valueParts.length > 0) {
        info[key.trim()] = valueParts.join(':').trim();
      }
    }
    return {
      name: info['Name'] || domainName,
      uuid: info['UUID'] || '',
      state: info['State'] || 'unknown',
      vcpus: parseInt(info['CPU(s)'] || '0', 10),
      memoryKb: parseInt(info['Max memory']?.replace(/\D/g, '') || '0', 10),
      cpuTime: parseFloat(info['CPU time'] || '0'),
    };
  }

  /** Define and start a new VM */
  async createDomain(
    xml: string,
    connectUri?: string,
  ): Promise<string> {
    // Write XML to a temp file, define, then start
    const fs = await import('fs/promises');
    const os = await import('os');
    const path = await import('path');
    const tmpFile = path.join(
      os.tmpdir(),
      `vm-${Date.now()}-${Math.random().toString(36).slice(2)}.xml`,
    );
    await fs.writeFile(tmpFile, xml, 'utf-8');

    try {
      const defineOutput = await this.virsh(['define', tmpFile], connectUri);
      this.logger.log(`Domain defined: ${defineOutput}`);

      // Extract domain name from XML
      const nameMatch = xml.match(/<name>(.+?)<\/name>/);
      const domainName = nameMatch?.[1];
      if (domainName) {
        await this.virsh(['start', domainName], connectUri);
        this.logger.log(`Domain started: ${domainName}`);
      }
      return domainName || 'unknown';
    } finally {
      await fs.unlink(tmpFile).catch(() => {});
    }
  }

  /** Start a domain */
  async startDomain(name: string, connectUri?: string): Promise<void> {
    await this.virsh(['start', name], connectUri);
  }

  /** Shutdown a domain gracefully */
  async shutdownDomain(name: string, connectUri?: string): Promise<void> {
    await this.virsh(['shutdown', name], connectUri);
  }

  /** Force stop a domain */
  async destroyDomain(name: string, connectUri?: string): Promise<void> {
    await this.virsh(['destroy', name], connectUri);
  }

  /** Pause a domain */
  async suspendDomain(name: string, connectUri?: string): Promise<void> {
    await this.virsh(['suspend', name], connectUri);
  }

  /** Resume a paused domain */
  async resumeDomain(name: string, connectUri?: string): Promise<void> {
    await this.virsh(['resume', name], connectUri);
  }

  /** Undefine (delete) a domain */
  async undefineDomain(
    name: string,
    connectUri?: string,
    removeStorage = false,
  ): Promise<void> {
    const args = ['undefine', name];
    if (removeStorage) {
      args.push('--remove-all-storage');
    }
    await this.virsh(args, connectUri);
  }

  /** Get domain stats for monitoring */
  async getDomainStats(
    name: string,
    connectUri?: string,
  ): Promise<LibvirtDomainStats> {
    // Get CPU stats
    let cpuUsage = 0;
    try {
      const cpuOut = await this.virsh(['domstats', name, '--cpu-total'], connectUri);
      const cpuTimeMatch = cpuOut.match(/cpu\.time=(\d+)/);
      if (cpuTimeMatch) {
        cpuUsage = parseFloat(cpuTimeMatch[1]);
      }
    } catch {
      // stats may not be available for stopped VMs
    }

    // Get memory stats
    let memUsed = 0;
    let memTotal = 0;
    try {
      const memOut = await this.virsh(['dommemstat', name], connectUri);
      for (const line of memOut.split('\n')) {
        const [key, val] = line.trim().split(/\s+/);
        if (key === 'actual') memTotal = parseInt(val, 10);
        if (key === 'rss') memUsed = parseInt(val, 10);
      }
    } catch {
      // ignore
    }

    // Get network stats
    let rxBytes = 0;
    let txBytes = 0;
    try {
      const netOut = await this.virsh(
        ['domifstat', name, '--interface', 'vnet0'],
        connectUri,
      );
      for (const line of netOut.split('\n')) {
        if (line.includes('rx_bytes')) {
          rxBytes = parseInt(line.split(/\s+/).pop() || '0', 10);
        }
        if (line.includes('tx_bytes')) {
          txBytes = parseInt(line.split(/\s+/).pop() || '0', 10);
        }
      }
    } catch {
      // ignore
    }

    return {
      cpuUsagePercent: cpuUsage,
      memoryUsedKb: memUsed,
      memoryTotalKb: memTotal,
      networkRxBytes: rxBytes,
      networkTxBytes: txBytes,
    };
  }

  /** Generate libvirt XML for a new VM */
  generateDomainXml(params: {
    name: string;
    vcpus: number;
    memoryMb: number;
    diskGb: number;
    osImage?: string;
    networkBridge?: string;
  }): string {
    const memoryKb = params.memoryMb * 1024;
    const bridge = params.networkBridge || 'virbr0';
    const diskPath = `/var/lib/libvirt/images/${params.name}.qcow2`;
    const osImage = params.osImage || '';

    // If osImage is provided, we use it as backing file; otherwise create a blank disk
    const diskSource = osImage
      ? `<disk type='file' device='disk'>
        <driver name='qemu' type='qcow2'/>
        <source file='${diskPath}'/>
        <backingStore>
          <source file='${osImage}'/>
          <format type='qcow2'/>
        </backingStore>
        <target dev='vda' bus='virtio'/>
      </disk>`
      : `<disk type='file' device='disk'>
        <driver name='qemu' type='qcow2'/>
        <source file='${diskPath}'/>
        <target dev='vda' bus='virtio'/>
      </disk>`;

    return `<domain type='kvm'>
  <name>${this.escapeXml(params.name)}</name>
  <memory unit='KiB'>${memoryKb}</memory>
  <vcpu placement='static'>${params.vcpus}</vcpu>
  <os>
    <type arch='x86_64' machine='pc-q35-6.2'>hvm</type>
    <boot dev='hd'/>
  </os>
  <features>
    <acpi/>
    <apic/>
  </features>
  <cpu mode='host-passthrough'/>
  <devices>
    ${diskSource}
    <interface type='bridge'>
      <source bridge='${this.escapeXml(bridge)}'/>
      <model type='virtio'/>
    </interface>
    <serial type='pty'>
      <target port='0'/>
    </serial>
    <console type='pty'>
      <target type='serial' port='0'/>
    </console>
    <graphics type='vnc' port='-1' autoport='yes' listen='0.0.0.0'/>
  </devices>
</domain>`;
  }

  private escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  /** Check if libvirt is available on this host */
  async checkConnection(connectUri?: string): Promise<boolean> {
    try {
      await this.virsh(['version'], connectUri);
      return true;
    } catch {
      return false;
    }
  }

  /** Get host total memory and CPU via nodeinfo */
  async getHostResources(connectUri?: string): Promise<{
    cpuCores: number;
    memoryTotalMb: number;
  }> {
    const info = await this.getNodeInfo(connectUri);
    return {
      cpuCores: info.cpuCores,
      memoryTotalMb: Math.round(info.memoryKb / 1024),
    };
  }
}
