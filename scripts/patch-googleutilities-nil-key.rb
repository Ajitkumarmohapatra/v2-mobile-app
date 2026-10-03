module GoogleUtilitiesNilKeyPatch
  SOURCE = 'GoogleUtilities/GoogleUtilities/Network/GULMutableDictionary.m'

  PATCHES = [
    [
      <<~OLD,
        - (void)setObject:(id)object forKey:(id<NSCopying>)key {
          dispatch_async(_queue, ^{
            [self->_objects setObject:object forKey:key];
          });
        }
      OLD
      <<~NEW,
        - (void)setObject:(id)object forKey:(id<NSCopying>)key {
          if (key == nil || object == nil) {
            return;
          }
          dispatch_async(_queue, ^{
            [self->_objects setObject:object forKey:key];
          });
        }
      NEW
    ],
    [
      <<~OLD,
        - (void)removeObjectForKey:(id)key {
          dispatch_async(_queue, ^{
            [self->_objects removeObjectForKey:key];
          });
        }
      OLD
      <<~NEW,
        - (void)removeObjectForKey:(id)key {
          if (key == nil) {
            return;
          }
          dispatch_async(_queue, ^{
            [self->_objects removeObjectForKey:key];
          });
        }
      NEW
    ],
    [
      <<~OLD,
        - (void)setObject:(id)obj forKeyedSubscript:(id<NSCopying>)key {
          dispatch_async(_queue, ^{
            self->_objects[key] = obj;
          });
        }
      OLD
      <<~NEW,
        - (void)setObject:(id)obj forKeyedSubscript:(id<NSCopying>)key {
          if (key == nil) {
            return;
          }
          dispatch_async(_queue, ^{
            self->_objects[key] = obj;
          });
        }
      NEW
    ],
  ].freeze

  def self.apply(pods_root)
    path = File.join(pods_root, SOURCE)
    source = File.read(path)
    patched = source.dup

    PATCHES.each do |old_code, new_code|
      next if patched.include?(new_code)

      raise "Unexpected GoogleUtilities source at #{path}" unless patched.include?(old_code)

      patched.sub!(old_code, new_code)
    end

    return if patched == source

    File.chmod(File.stat(path).mode | 0o200, path)
    File.write(path, patched)
  end
end
