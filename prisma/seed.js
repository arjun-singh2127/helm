// Seeds a demo account you can log into immediately.
//   email: demo@pm.local   password: password123
//
// Safe to run repeatedly: it clears and recreates the demo workspace data.

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function daysFromNow(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
}

async function main() {
  const passwordHash = await bcrypt.hash('password123', 10);

  const demo = await prisma.user.upsert({
    where: { email: 'demo@pm.local' },
    update: { name: 'Demo User', passwordHash },
    create: { email: 'demo@pm.local', name: 'Demo User', passwordHash },
  });

  const teammate = await prisma.user.upsert({
    where: { email: 'teammate@pm.local' },
    update: { name: 'Sam Teammate', passwordHash },
    create: { email: 'teammate@pm.local', name: 'Sam Teammate', passwordHash },
  });

  // Personal workspace for the demo user.
  const existingPersonal = await prisma.workspace.findFirst({
    where: { name: 'Demo Personal', memberships: { some: { userId: demo.id } } },
  });
  if (!existingPersonal) {
    await prisma.workspace.create({
      data: {
        name: 'Demo Personal',
        type: 'personal',
        memberships: { create: { userId: demo.id, role: 'owner' } },
        projects: {
          create: {
            name: 'Home Renovation',
            description: 'Personal project to remodel the kitchen.',
            status: 'active',
            startDate: daysFromNow(-10),
            endDate: daysFromNow(40),
            tasks: {
              create: [
                { title: 'Get contractor quotes', status: 'done', completed: true, priority: 'high' },
                { title: 'Choose cabinets', status: 'doing', priority: 'medium' },
                { title: 'Schedule plumbing', status: 'todo', priority: 'high', dueDate: daysFromNow(7) },
              ],
            },
            budgetItems: {
              create: [
                { label: 'Cabinets', category: 'Materials', plannedAmount: 6000, actualAmount: 5200 },
                { label: 'Labor', category: 'Services', plannedAmount: 4000, actualAmount: 1500 },
              ],
            },
          },
        },
      },
    });
  }

  // Corporate workspace, rebuilt each run for a predictable demo.
  const acme = await prisma.workspace.findFirst({ where: { name: 'Acme Inc' } });
  if (acme) {
    await prisma.workspace.delete({ where: { id: acme.id } });
  }

  await prisma.workspace.create({
    data: {
      name: 'Acme Inc',
      type: 'corporate',
      memberships: {
        create: [
          { userId: demo.id, role: 'owner' },
          { userId: teammate.id, role: 'member' },
        ],
      },
      capitalSources: {
        create: [
          { name: 'Seed round', kind: 'equity', amount: 250000 },
          { name: 'Operating cash', kind: 'cash', amount: 80000 },
        ],
      },
      projects: {
        create: {
          name: 'Website Relaunch',
          description: 'Rebuild the marketing site and launch the new brand.',
          status: 'active',
          startDate: daysFromNow(-20),
          endDate: daysFromNow(30),
          tasks: {
            create: [
              { title: 'Finalize brand guidelines', status: 'done', completed: true, priority: 'high' },
              { title: 'Design homepage', status: 'doing', priority: 'high' },
              { title: 'Build CMS integration', status: 'todo', priority: 'medium', dueDate: daysFromNow(5) },
              { title: 'QA and launch', status: 'todo', priority: 'high', dueDate: daysFromNow(-2) },
            ],
          },
          milestones: {
            create: [
              { title: 'Design sign-off', date: daysFromNow(3), status: 'upcoming' },
              { title: 'Beta launch', date: daysFromNow(-1), status: 'at_risk' },
              { title: 'Public launch', date: daysFromNow(28), status: 'upcoming' },
            ],
          },
          budgetItems: {
            create: [
              { label: 'Design agency', category: 'Services', plannedAmount: 20000, actualAmount: 18000 },
              { label: 'Ad campaign', category: 'Marketing', plannedAmount: 15000, actualAmount: 16500 },
              { label: 'Sponsorship income', category: 'Revenue', type: 'income', plannedAmount: 5000, actualAmount: 5000 },
            ],
          },
        },
      },
    },
  });

  console.log('Seed complete. Login: demo@pm.local / password123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
