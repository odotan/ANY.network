// Folder names here are all small letters, so /OS opens /os. Any other name gets a heading of its own.
{
  const { pathname, search, hash } = location, small = pathname.toLowerCase();
  if (small !== pathname) location.replace(small + search + hash);
  let name = pathname.replace(/^\/|\/$/g, '');
  try { name = decodeURIComponent(name); } catch {}
  if (name && name.length <= 24) document.getElementById('what').textContent = LANG('There’s nothing at “{name}” yet', { name });
}
