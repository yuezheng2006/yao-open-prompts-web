import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';

interface PromptMetadata {
  title: string;
  category: string;
  subcategory?: string;
  source_section?: string;
  author?: string;
  version?: string;
  created?: string;
  status?: string;
  tags?: string;
}

interface Prompt {
  id: string;
  slug: string;
  title: string;
  category: string;
  subcategory?: string;
  author?: string;
  version?: string;
  created?: string;
  status?: string;
  tags: string[];
  content: string;
  excerpt: string;
}

const PROMPTS_DIR = path.join(process.cwd(), '..', 'prompts');
const OUTPUT_FILE = path.join(process.cwd(), 'public', 'prompts.json');

function getAllPromptFiles(dir: string): string[] {
  const files: string[] = [];

  function traverse(currentDir: string) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);

      if (entry.isDirectory()) {
        traverse(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'README.md') {
        files.push(fullPath);
      }
    }
  }

  traverse(dir);
  return files;
}

function parsePromptFile(filePath: string): Prompt | null {
  try {
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    const { data, content } = matter(fileContent);
    const metadata = data as PromptMetadata;

    if (!metadata.title) {
      console.warn(`Skipping ${filePath}: missing title`);
      return null;
    }

    const relativePath = path.relative(PROMPTS_DIR, filePath);
    const slug = relativePath.replace(/\.md$/, '').replace(/\\/g, '/');
    const id = slug.replace(/\//g, '-');

    // Extract excerpt (first 200 chars of content, excluding frontmatter)
    const excerpt = content
      .replace(/^#.*$/gm, '')
      .replace(/```[\s\S]*?```/g, '')
      .trim()
      .substring(0, 200)
      .replace(/\n/g, ' ') + '...';

    const tags = metadata.tags
      ? metadata.tags.split(',').map(t => t.trim()).filter(Boolean)
      : [];

    return {
      id,
      slug,
      title: metadata.title,
      category: metadata.category || 'Uncategorized',
      subcategory: metadata.subcategory,
      author: metadata.author,
      version: metadata.version,
      created: metadata.created,
      status: metadata.status,
      tags,
      content,
      excerpt
    };
  } catch (error) {
    console.error(`Error parsing ${filePath}:`, error);
    return null;
  }
}

function main() {
  console.log('Parsing prompts from:', PROMPTS_DIR);

  const promptFiles = getAllPromptFiles(PROMPTS_DIR);
  console.log(`Found ${promptFiles.length} prompt files`);

  const prompts: Prompt[] = [];

  for (const file of promptFiles) {
    const prompt = parsePromptFile(file);
    if (prompt) {
      prompts.push(prompt);
    }
  }

  console.log(`Successfully parsed ${prompts.length} prompts`);

  // Ensure public directory exists
  const publicDir = path.dirname(OUTPUT_FILE);
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  // Write to JSON file
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(prompts, null, 2));
  console.log(`Prompts data written to ${OUTPUT_FILE}`);

  // Generate category stats
  const categoryStats = prompts.reduce((acc, prompt) => {
    acc[prompt.category] = (acc[prompt.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  console.log('\nCategory breakdown:');
  Object.entries(categoryStats)
    .sort(([, a], [, b]) => b - a)
    .forEach(([category, count]) => {
      console.log(`  ${category}: ${count}`);
    });
}

main();
