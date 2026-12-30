import { dotnet } from './_framework/dotnet.js';

/** Starts C# and gives the numbers that the rules own. */
export async function ready() {
  const { getAssemblyExports } = await dotnet.create();
  const { Calls } = (await getAssemblyExports('Web')).Unreadable;
  const [wait, half, speed, length, tests, unread, unreadable, pause] = Calls.Constants();
  return { wait, half, speed, length, tests, unread, unreadable, pause };
}
