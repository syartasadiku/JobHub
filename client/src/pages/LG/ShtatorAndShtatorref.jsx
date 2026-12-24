import React, { useState, useEffect } from 'react';

const ShowShtators = () => {
  const [shtator, setshtator] = useState([]);
  const [shtatorref, setshtatorref] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState(''); // 'shtator' or 'shtatorref'
  const [selectedEntity, setSelectedEntity] = useState(null); // Either Shtator or Shtatorref
  const [entityName, setEntityName] = useState('');
  const [shtatorIsActive, setshtatorIsActive] = useState(false); // Default to false
  const [shtatorrefIsActive, setshtatorrefIsActive] = useState(false); // Default to false
  const [selectedShtatorId, setSelectedShtatorId] = useState(null); // For linking Shtatorref
  const [entityStartDate, setEntityStartDate] = useState(''); // For Shtatorref

  useEffect(() => {
    fetchShtator();
    fetchShtatorref();
  }, []);

  const fetchShtator = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/shtator');
      const data = await response.json();
      setshtator(data);
    } catch (error) {
      console.error('Error fetching shtator:', error);
    }
  };

  const fetchShtatorref = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/shtatorref');
      const data = await response.json();
      setshtatorref(data);
    } catch (error) {
      console.error('Error fetching shtatorref:', error);
    }
  };

  const handleEditClick = (entity, mode) => {
    setModalMode(mode);
    setSelectedEntity(entity);
    setEntityName(mode === 'shtator' ? entity.shtatorFullName : entity.ShtatorrefName);
    setshtatorIsActive(mode === 'shtator' ? entity.shtatorIsActive : false); // Reset to false for Shtatorref
    setshtatorrefIsActive(mode === 'shtatorref' ? entity.ShtatorrefIsActive : false); // Reset to false for Shtator

    if (mode === 'shtatorref') {
      setSelectedShtatorId(entity.ShtatorId);
      setEntityStartDate(entity.ShtatorrefStartDate); // Set start date for editing
    } else {
      setSelectedShtatorId(null);
      setEntityStartDate(''); // Reset for Shtator
    }
    setShowModal(true);
  };

  const handleDelete = async (entity, type) => {
    const url = type === 'shtator' 
      ? `http://localhost:5000/api/shtator/${entity.id}` 
      : `http://localhost:5000/api/shtatorref/${entity.id}`;

    try {
      const response = await fetch(url, { method: 'DELETE' });
      if (!response.ok) throw new Error('Error deleting entity');

      fetchShtator();
      fetchShtatorref();
    } catch (error) {
      console.error('Error deleting entity:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const updatedData = {
      shtatorFullName: modalMode === 'shtator' ? entityName : undefined,
      shtatorIsActive: modalMode === 'shtator' ? shtatorIsActive : undefined,
      ShtatorrefName: modalMode === 'shtatorref' ? entityName : undefined,
      ShtatorrefIsActive: modalMode === 'shtatorref' ? shtatorrefIsActive : undefined,
      ShtatorId: modalMode === 'shtatorref' ? selectedShtatorId : undefined,
      ShtatorrefStartDate: modalMode === 'shtatorref' ? entityStartDate : undefined, // Include StartDate for Shtatorref
    };

    const isUpdate = selectedEntity && selectedEntity.id;

    const url = isUpdate
      ? modalMode === 'shtator'
        ? `http://localhost:5000/api/shtator/${selectedEntity.id}`
        : `http://localhost:5000/api/shtatorref/${selectedEntity.id}`
      : modalMode === 'shtator'
        ? 'http://localhost:5000/api/shtator'
        : 'http://localhost:5000/api/shtatorref';

    const method = isUpdate ? 'PUT' : 'POST';

    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedData),
      });

      if (!response.ok) throw new Error('Network response was not ok');
      fetchShtator();
      fetchShtatorref();
      setShowModal(false); // Close modal
    } catch (error) {
      console.error('Error saving data:', error);
    }
  };

  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold">Shtators and Shtatorrefs</h1>
      
      {/* Shtator Section */}
      <h2 className="text-xl mt-4 font-semibold">Shtators</h2>
      <button
        onClick={() => handleEditClick({}, 'shtator')}
        className="bg-green-500 text-white px-4 py-1 rounded mt-2"
      >
        Add New Shtator
      </button>
      <ul className="mt-4 space-y-2">
        {shtator.map((shtator) => (
          <li key={shtator.id} className="flex justify-between items-center p-2 border rounded">
            <span>
              ID: {shtator.id} - Name: {shtator.shtatorFullName} - Active: {shtator.shtatorIsActive !== undefined ? shtator.shtatorIsActive.toString() : 'false'}
            </span>
            <div>
              <button
                onClick={() => handleEditClick(shtator, 'shtator')}
                className="ml-2 bg-blue-500 text-white px-4 py-1 rounded"
              >
                Edit
              </button>
              <button
                onClick={() => handleDelete(shtator, 'shtator')}
                className="ml-2 bg-red-500 text-white px-4 py-1 rounded"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      {/* Shtatorref Section */}
      <h2 className="text-xl mt-6 font-semibold">Shtatorrefs</h2>
      <button
        onClick={() => handleEditClick({}, 'shtatorref')}
        className="bg-green-500 text-white px-4 py-1 rounded mt-2"
      >
        Add New Shtatorref
      </button>
      <ul className="mt-4 space-y-2">
        {shtatorref.map((shtatorref) => (
          <li key={shtatorref.id} className="flex justify-between items-center p-2 border rounded">
            <span>
              ID: {shtatorref.id} - Name: {shtatorref.ShtatorrefName} - Start Date: {shtatorref.ShtatorrefStartDate} - (Shtator ID: {shtatorref.ShtatorId}) 
            </span>
            <div>
              <button
                onClick={() => handleEditClick(shtatorref, 'shtatorref')}
                className="ml-2 bg-blue-500 text-white px-4 py-1 rounded"
              >
                Edit
              </button>
              <button
                onClick={() => handleDelete(shtatorref, 'shtatorref')}
                className="ml-2 bg-red-500 text-white px-4 py-1 rounded"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      {/* Modal for Insert/Update */}
      {showModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-lg w-96 p-4">
            <h2 className="text-xl font-bold mb-4">
              {modalMode === 'shtator' ? (selectedEntity ? 'Edit Shtator' : 'Add New Shtator') : (selectedEntity ? 'Edit Shtatorref' : 'Add New Shtatorref')}
            </h2>
            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-1">
                  {modalMode === 'shtator' ? 'Shtator Name' : 'Shtatorref Name'}
                </label>
                <input
                  type="text"
                  value={entityName}
                  onChange={(e) => setEntityName(e.target.value)}
                  required
                  className="border p-2 rounded w-full"
                />
              </div>

              {modalMode === 'shtator' && (
                <div className="flex items-center mb-4">
                  <input
                    type="checkbox"
                    checked={shtatorIsActive}
                    onChange={(e) => setshtatorIsActive(e.target.checked)}
                    className="mr-2"
                  />
                  <label>Is Active</label>
                </div>
              )}

              {modalMode === 'shtatorref' && (
                <>
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">Shtator</label>
                    <select
                      value={selectedShtatorId || ''}
                      onChange={(e) => setSelectedShtatorId(e.target.value)}
                      required
                      className="border p-2 rounded w-full"
                    >
                      <option value="">Select Shtator</option>
                      {shtator.map((shtator) => (
                        <option key={shtator.id} value={shtator.id}>
                          {shtator.shtatorFullName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">Start Date</label>
                    <input
                      type="date"
                      value={entityStartDate}
                      onChange={(e) => setEntityStartDate(e.target.value)}
                      required
                      className="border p-2 rounded w-full"
                    />
                  </div>
                </>
              )}

              <button type="submit" className="bg-blue-500 text-white px-4 py-1 rounded">
                {selectedEntity ? 'Update' : 'Add'}
              </button>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="bg-gray-500 text-white px-4 py-1 rounded ml-2"
              >
                Cancel
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShowShtators;
