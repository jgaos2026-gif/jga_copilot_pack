#!/usr/bin/env node
/**
 * Local security evidence inventory.
 *
 * This script reports checks that can be established locally and explicitly
 * marks controls requiring deployment/device/independent evidence as unverified.
 * It is not a production certification.
 */

import { promises as fs } from 'fs'
import path from 'path'
import { execSync } from 'child_process'

interface SecurityCheck {
  name: string
  category: 'secret-scanning' | 'dependency' | 'architecture' | 'compliance' | 'encryption'
  severity: 'critical' | 'high' | 'medium' | 'low'
  passed: boolean
  details: string
}

class SecurityAuditor {
  private checks: SecurityCheck[] = []
  private critical = false

  async run(): Promise<void> {
    console.log('\n=== JGA LOCAL SECURITY EVIDENCE INVENTORY ===')
    console.log('This is a local source inventory, not production certification.\n')

    await this.scanTrackedSecrets()
    await this.scanDependencies()
    await this.auditArchitecture()
    await this.auditEncryption()
    await this.auditCompliance()
    this.printReport()

    process.exit(this.critical ? 1 : 0)
  }

  private async scanTrackedSecrets(): Promise<void> {
    let tracked: string[] = []
    try {
      tracked = execSync('git ls-files', { encoding: 'utf8' })
        .split(/\r?\n/)
        .filter(Boolean)
    } catch {
      this.checks.push({
        name: 'Tracked secret-file inventory',
        category: 'secret-scanning',
        severity: 'critical',
        passed: false,
        details: 'Could not enumerate tracked files with git ls-files.',
      })
      return
    }

    const trackedEnvFiles = tracked.filter((file) => {
      const base = path.basename(file)
      return base.startsWith('.env') && base !== '.env.example' && base !== '.env.template'
    })
    const gitignore = await fs.readFile(path.join(process.cwd(), '.gitignore'), 'utf8').catch(() => '')
    const ignoresEnv = gitignore.split(/\r?\n/).some((line) => line.trim() === '.env*' || line.trim() === '.env')
    const passed = trackedEnvFiles.length === 0 && ignoresEnv

    this.checks.push({
      name: 'Tracked environment-secret files excluded',
      category: 'secret-scanning',
      severity: 'critical',
      passed,
      details: passed
        ? 'No tracked .env secret files found; .gitignore contains an environment-file exclusion.'
        : `Tracked env files: ${trackedEnvFiles.join(', ') || 'none'}; .gitignore exclusion present: ${ignoresEnv}.`,
    })
  }

  private async scanDependencies(): Promise<void> {
    try {
      const output = execSync('npm audit --json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
      const audit = JSON.parse(output) as {
        vulnerabilities?: Record<string, { severity?: string }>
      }
      const severities = Object.values(audit.vulnerabilities ?? {}).map((item) => item.severity)
      const critical = severities.filter((value) => value === 'critical').length
      const high = severities.filter((value) => value === 'high').length
      this.checks.push({
        name: 'Dependency vulnerability audit',
        category: 'dependency',
        severity: 'critical',
        passed: critical === 0 && high === 0,
        details: `Critical: ${critical}; high: ${high}. Moderate/low findings, if any, require separate review.`,
      })
    } catch (error) {
      const output = (error as { stdout?: string }).stdout
      let details = 'npm audit failed or returned a non-zero exit status.'
      if (typeof output === 'string') {
        try {
          const audit = JSON.parse(output) as {
            vulnerabilities?: Record<string, { severity?: string }>
          }
          const severities = Object.values(audit.vulnerabilities ?? {}).map((item) => item.severity)
          details = `Audit exit was non-zero. Critical: ${severities.filter((value) => value === 'critical').length}; high: ${severities.filter((value) => value === 'high').length}.`
        } catch {
          // Keep the explicit failure detail.
        }
      }
      this.checks.push({
        name: 'Dependency vulnerability audit',
        category: 'dependency',
        severity: 'critical',
        passed: false,
        details,
      })
    }
  }

  private async auditArchitecture(): Promise<void> {
    const unresolved = [
      ['Owner-authenticated protected-action proof', 'No independently verified owner approval receipt, expiry, replay, and payload-binding proof is attached to this repository audit.'],
      ['Tenant and public-boundary penetration proof', 'Static source presence is not proof of tenant isolation or resistance to authorization bypass.'],
      ['Independent witness and recovery proof', 'No independently held witness receipt or adversarial recovery/rollback device log is attached.'],
    ]
    for (const [name, details] of unresolved) {
      this.checks.push({
        name,
        category: 'architecture',
        severity: 'critical',
        passed: false,
        details,
      })
    }
  }

  private async auditEncryption(): Promise<void> {
    const unresolved = [
      ['Transport encryption and mTLS', 'No deployed certificate-chain, mutual-authentication, or packet-capture evidence is attached.'],
      ['Encryption at rest', 'No deployed storage encryption configuration or restore test evidence is attached.'],
      ['Key custody and rotation', 'No KMS/HSM custody, rotation, revocation, or recovery log is attached.'],
    ]
    for (const [name, details] of unresolved) {
      this.checks.push({
        name,
        category: 'encryption',
        severity: 'critical',
        passed: false,
        details,
      })
    }
  }

  private async auditCompliance(): Promise<void> {
    this.checks.push({
      name: 'Independent compliance evidence',
      category: 'compliance',
      severity: 'critical',
      passed: false,
      details: 'No signed, independently reviewed compliance artifact is attached to this local source audit.',
    })
  }

  private printReport(): void {
    this.critical = this.checks.some((check) => !check.passed && check.severity === 'critical')
    const categories = new Map<string, SecurityCheck[]>()
    for (const check of this.checks) {
      const list = categories.get(check.category) ?? []
      list.push(check)
      categories.set(check.category, list)
    }

    for (const [category, checks] of categories) {
      console.log(`\n${category.toUpperCase()}:`)
      for (const check of checks) {
        console.log(`  ${check.passed ? 'PASS' : 'UNVERIFIED/FAIL'} [${check.severity}] ${check.name}`)
        console.log(`    ${check.details}`)
      }
    }

    const passed = this.checks.filter((check) => check.passed).length
    const failed = this.checks.length - passed
    console.log(`\nChecks passed: ${passed}/${this.checks.length}`)
    console.log(`Unverified/failed: ${failed}`)
    console.log(`Status: ${this.critical ? 'NOT CERTIFIED - critical evidence gaps remain' : 'LOCAL CHECKS PASSED - not production certification'}`)
  }
}

new SecurityAuditor().run().catch((error: unknown) => {
  console.error('Security evidence inventory failed:', error)
  process.exit(1)
})
